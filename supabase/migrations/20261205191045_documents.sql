-- ServiceDesk 2.0, P0.10: kontrola jakości (D6), wydanie (D7), dokumenty przyjęcia i wydania,
-- oraz D20: klient wymaga tylko jednej z danych: imię, nazwisko, telefon lub e-mail.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone.

-- D20 ---------------------------------------------------------------------------

alter table public.customers
  alter column last_name drop not null,
  alter column phone drop not null,
  alter column phone_normalized drop not null,
  add constraint customers_identified check (
    coalesce(nullif(btrim(first_name), ''), nullif(btrim(last_name), ''),
             nullif(btrim(phone), ''), nullif(btrim(email), '')) is not null),
  add constraint customers_phone_pair check ((phone is null) = (phone_normalized is null));

-- Tabele ------------------------------------------------------------------------

create table public.quality_checks (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  employee_id uuid not null references public.employees on delete restrict,
  fault_verified boolean not null,
  device_tested boolean not null,
  accessories_complete boolean not null,
  data_policy_respected boolean not null,
  passed boolean not null generated always as
    (fault_verified and device_tested and accessories_complete and data_policy_respected) stored,
  notes text,
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  created_at timestamptz not null default clock_timestamp()
);
create index quality_checks_order on public.quality_checks (order_id);

-- Jedno wydanie na zlecenie. Akcesoria to kody z przyjęcia.
create table public.order_releases (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.service_orders on delete restrict,
  employee_id uuid not null references public.employees on delete restrict,
  recipient_name text not null check (btrim(recipient_name) <> ''),
  returned_accessories text[] not null default '{}',
  returned_other boolean not null default false,
  notes text,
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  released_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['quality_checks', 'order_releases'] loop
    execute format('create trigger append_only before update or delete on public.%I
      for each row execute function private.reject_change()', t);
    execute format('create trigger append_only_truncate before truncate on public.%I
      for each statement execute function private.reject_change()', t);
    execute format('create trigger write_audit after insert or update or delete on public.%I
      for each row execute function private.write_audit()', t);
    execute format('create trigger active_employee before insert on public.%I
      for each row execute function private.require_active_employee(''employee_id'')', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy admin_select on public.%I for select to authenticated
      using ((select private.is_admin()))', t);
  end loop;
end $$;

-- Dokumenty ---------------------------------------------------------------------

-- Kopia danych z chwili wystawienia. Wywoływana tylko z issue_document.
create function private.document_snapshot(p_order_id uuid, p_type public.document_type)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'order_number', o.order_number,
    'received_at', o.received_at,
    'issued_at', now(),
    'status', o.status,
    'fault_description', o.fault_description,
    'received_by', receiver.name,
    'customer', jsonb_build_object('first_name', c.first_name, 'last_name', c.last_name,
      'phone', c.phone, 'email', c.email),
    'device', to_jsonb(d) - 'id' - 'order_id' - 'created_at',
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.name, 'description', i.description) order by s.name)
      from public.order_services i join public.service_catalog s on s.id = i.service_id
      where i.order_id = o.id), '[]'),
    'parts', coalesce((
      select jsonb_agg(to_jsonb(p) - 'id' - 'order_id' - 'created_at' order by p.position)
      from public.order_parts p where p.order_id = o.id), '[]'),
    'release', (
      select jsonb_build_object('released_at', r.released_at, 'released_by', e.name,
        'recipient_name', r.recipient_name, 'returned_accessories', to_jsonb(r.returned_accessories),
        'returned_other', r.returned_other, 'notes', r.notes)
      from public.order_releases r join public.employees e on e.id = r.employee_id
      where r.order_id = o.id and p_type = 'release'),
    'quality_check', (
      select jsonb_build_object('employee', e.name, 'created_at', q.created_at, 'notes', q.notes)
      from public.quality_checks q join public.employees e on e.id = q.employee_id
      where q.order_id = o.id and q.passed and p_type = 'release' and o.status = 'completed'
      order by q.created_at desc limit 1),
    'return_reason', (
      select h.reason from public.order_status_history h
      where h.order_id = o.id and h.to_status = o.status and p_type = 'release'
        and o.status in ('cancelled', 'uneconomical')
      order by h.id desc limit 1))
  from public.service_orders o
  join public.customers c on c.id = o.customer_id
  join public.employees receiver on receiver.id = o.received_by
  left join public.devices d on d.order_id = o.id
  where o.id = p_order_id
$$;

-- Nowy dokument albo kolejna wersja (korekta). Wcześniejsze zostają bez zmian.
create function public.issue_document(p_order_id uuid, p_type public.document_type) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  -- Blokada zlecenia porządkuje numery wersji.
  perform 1 from public.service_orders o where o.id = p_order_id for update;
  if not found or p_type is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  if p_type = 'release'
     and not exists (select 1 from public.order_releases r where r.order_id = p_order_id) then
    raise exception using errcode = 'SD002', message = 'Najpierw zapisz wydanie.';
  end if;
  insert into public.documents (order_id, type, version, snapshot, actor_id)
  select p_order_id, p_type, coalesce(max(d.version), 0) + 1,
    private.document_snapshot(p_order_id, p_type), v_actor
  from public.documents d where d.order_id = p_order_id and d.type = p_type
  returning id into v_id;
  return v_id;
end $$;

-- Kontrola jakości --------------------------------------------------------------

create function public.record_quality_check(p_order_id uuid, p_payload jsonb)
returns public.order_status
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_notes text := nullif(btrim(coalesce(p_payload ->> 'notes', '')), '');
  v_passed boolean;
  v_next public.order_status;
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is distinct from 'quality_check' then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie czeka na kontrolę jakości.';
  end if;
  insert into public.quality_checks (order_id, employee_id, fault_verified, device_tested,
    accessories_complete, data_policy_respected, notes, actor_id)
  values (p_order_id, (p_payload ->> 'employee_id')::uuid,
    coalesce((p_payload ->> 'fault_verified')::boolean, false),
    coalesce((p_payload ->> 'device_tested')::boolean, false),
    coalesce((p_payload ->> 'accessories_complete')::boolean, false),
    coalesce((p_payload ->> 'data_policy_respected')::boolean, false),
    v_notes, v_actor)
  returning passed into v_passed;

  v_next := case when v_passed then 'ready_for_pickup' else 'in_progress' end;
  update public.service_orders set status = v_next where id = p_order_id;
  insert into public.order_status_history (order_id, from_status, to_status, reason, actor_id)
  values (p_order_id, v_status, v_next,
    case when not v_passed then concat_ws(': ', 'Kontrola jakości niezaliczona', v_notes) end,
    v_actor);
  return v_next;
end $$;

-- Wydanie i zwrot ---------------------------------------------------------------

-- Z „gotowe do odbioru” kończy zlecenie. Anulowane i nieopłacalne zachowują status (D11).
create function public.release_order(p_order_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_recipient text := btrim(coalesce(p_payload ->> 'recipient_name', ''));
  v_returned text[];
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status not in ('ready_for_pickup', 'cancelled', 'uneconomical')
     or exists (select 1 from public.order_releases r where r.order_id = p_order_id) then
    raise exception using errcode = 'SD002', message = 'Tego zlecenia nie można teraz wydać.';
  end if;
  if v_recipient = ''
     or jsonb_typeof(coalesce(p_payload -> 'returned_accessories', '[]')) <> 'array' then
    raise exception using errcode = 'SD002', message = 'Niepełne dane wydania.';
  end if;
  v_returned := array(
    select jsonb_array_elements_text(coalesce(p_payload -> 'returned_accessories', '[]')));
  if not v_returned <@ coalesce(
      (select d.accessories from public.devices d where d.order_id = p_order_id), '{}') then
    raise exception using errcode = 'SD002', message = 'Tego akcesorium nie przyjęto.';
  end if;

  insert into public.order_releases (order_id, employee_id, recipient_name, returned_accessories,
    returned_other, notes, actor_id)
  values (p_order_id, (p_payload ->> 'employee_id')::uuid, v_recipient, v_returned,
    coalesce((p_payload ->> 'returned_other')::boolean, false),
    nullif(btrim(coalesce(p_payload ->> 'notes', '')), ''), v_actor);

  if v_status = 'ready_for_pickup' then
    update public.service_orders set status = 'completed' where id = p_order_id;
    insert into public.order_status_history (order_id, from_status, to_status, actor_id)
    values (p_order_id, v_status, 'completed', v_actor);
  end if;
  return public.issue_document(p_order_id, 'release');
end $$;

-- Przyjęcie od razu z dokumentem -------------------------------------------------

-- Dotychczasowa funkcja zostaje bez zmian jako rdzeń, niedostępny z API.
alter function public.create_service_order(uuid, jsonb) set schema private;
alter function private.create_service_order(uuid, jsonb) rename to create_service_order_core;
revoke execute on function private.create_service_order_core(uuid, jsonb)
  from public, anon, authenticated;

create function public.create_service_order(p_idempotency_key uuid, p_payload jsonb)
returns table (order_id uuid, order_number text)
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_id uuid;
  v_number text;
begin
  -- Rdzeń sprawdza uprawnienia i obsługuje ponowienia.
  select c.order_id, c.order_number into v_id, v_number
  from private.create_service_order_core(p_idempotency_key, p_payload) c;
  if not exists (select 1 from public.documents d where d.order_id = v_id and d.type = 'intake') then
    perform public.issue_document(v_id, 'intake');
  end if;
  return query select v_id, v_number;
end $$;

-- Lista i wyszukiwarka ----------------------------------------------------------

create or replace view public.order_list with (security_invoker = true) as
select o.id, o.order_number, o.status, o.priority, o.due_date, o.received_at,
  (o.received_at at time zone 'Europe/Warsaw')::date as received_day,
  o.assigned_technician, e.name as technician_name,
  c.id as customer_id,
  coalesce(nullif(concat_ws(' ', c.first_name, c.last_name), ''), c.email, c.phone) as customer_name,
  c.last_name as customer_last_name, c.phone, c.phone_normalized,
  d.type as device_type, concat_ws(' ', d.producer, d.model) as device_name, d.serial_number,
  c.email as customer_email,
  exists (select 1 from public.order_releases r where r.order_id = o.id) as released
from public.service_orders o
join public.customers c on c.id = o.customer_id
left join public.devices d on d.order_id = o.id
left join public.employees e on e.id = o.assigned_technician;

create or replace function public.search_orders(p_text text, p_digits text)
returns setof public.order_list
language sql stable security invoker set search_path = ''
as $$
  select * from public.order_list l
  where (p_text <> '' and (
      strpos(lower(l.order_number), lower(p_text)) > 0
      or strpos(lower(l.customer_name), lower(p_text)) > 0
      or strpos(lower(coalesce(l.customer_email, '')), lower(p_text)) > 0
      or strpos(lower(l.device_name), lower(p_text)) > 0
      or strpos(lower(coalesce(l.serial_number, '')), lower(p_text)) > 0))
    or (p_digits <> '' and strpos(l.phone_normalized, p_digits) > 0)
$$;

-- Uprawnienia --------------------------------------------------------------------

revoke execute on function private.document_snapshot(uuid, public.document_type)
  from public, anon, authenticated;
revoke execute on function public.issue_document(uuid, public.document_type) from public, anon;
revoke execute on function public.record_quality_check(uuid, jsonb) from public, anon;
revoke execute on function public.release_order(uuid, jsonb) from public, anon;
revoke execute on function public.create_service_order(uuid, jsonb) from public, anon;
grant execute on function public.issue_document(uuid, public.document_type) to authenticated;
grant execute on function public.record_quality_check(uuid, jsonb) to authenticated;
grant execute on function public.release_order(uuid, jsonb) to authenticated;
grant execute on function public.create_service_order(uuid, jsonb) to authenticated;

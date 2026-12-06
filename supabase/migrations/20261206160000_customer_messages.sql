-- ServiceDesk 2.0, E2b: komunikaty dla klienta i powód zwrotu dla klienta (D36, D37).
-- Komunikat to wersjonowany tekst zlecenia: szkic -> publikacja -> wycofanie. Poprawka to nowy wiersz
-- (`corrects_id`); stara opublikowana wersja zostaje opublikowana, dopóki nie opublikuje się nowej.
-- Treść trafia na wydruk wydania lub zwrotu tylko wtedy, gdy ją opublikowano i wybrano w oknie wydruku.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone (zamknięte zlecenie, zła treść, zły stan).

create table public.order_customer_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  body text not null check (body = btrim(body) and char_length(body) between 1 and 600),
  corrects_id uuid references public.order_customer_messages on delete restrict,
  request_key uuid not null unique,
  created_at timestamptz not null default clock_timestamp(),
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  published_at timestamptz,
  published_by uuid references auth.users on delete restrict,
  withdrawn_at timestamptz,
  withdrawn_by uuid references auth.users on delete restrict,
  constraint order_customer_messages_published check ((published_at is null) = (published_by is null)),
  constraint order_customer_messages_withdrawn check ((withdrawn_at is null) = (withdrawn_by is null))
);
create index order_customer_messages_order on public.order_customer_messages (order_id, created_at);
-- Poprawiać można każdą wersję tylko raz: łańcuch korekt się nie rozgałęzia.
create unique index order_customer_messages_one_correction
  on public.order_customer_messages (corrects_id) where corrects_id is not null;

-- Dozwolone tylko jednorazowe ustawienie publikacji i wycofania; reszta niezmienna, usuwanie zablokowane.
create function private.guard_customer_message() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE'
     and (new.id, new.order_id, new.body, new.corrects_id, new.request_key, new.created_at, new.actor_id)
       is not distinct from
         (old.id, old.order_id, old.body, old.corrects_id, old.request_key, old.created_at, old.actor_id)
     and (old.published_at is null or (new.published_at, new.published_by)
       is not distinct from (old.published_at, old.published_by))
     and (old.withdrawn_at is null or (new.withdrawn_at, new.withdrawn_by)
       is not distinct from (old.withdrawn_at, old.withdrawn_by)) then
    return new;
  end if;
  raise exception 'Komunikatu nie można zmieniać ani usuwać.';
end $$;
create trigger guard_customer_message before update or delete on public.order_customer_messages
  for each row execute function private.guard_customer_message();
create trigger guard_customer_message_truncate before truncate on public.order_customer_messages
  for each statement execute function private.reject_change();
create trigger write_audit after insert or update or delete on public.order_customer_messages
  for each row execute function private.write_audit();

alter table public.order_customer_messages enable row level security;
revoke all on public.order_customer_messages from anon, authenticated;
grant select on public.order_customer_messages to authenticated;
create policy staff_select on public.order_customer_messages for select to authenticated
  using ((select private.is_staff()));

-- Nowe zdarzenia audytu (reszta bez zmian). Treść komunikatu nie ma wartości w audycie.
create or replace function private.audit_events(p_table text, p_op text, p_changed text[]) returns text[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(e.name order by e.position), '{}')
  from (values
    (1, 'service_orders', 'INSERT', null, 'order_received'),
    (2, 'service_orders', 'UPDATE', array['status'], 'status_changed'),
    (3, 'service_orders', 'UPDATE', array['priority'], 'priority_changed'),
    (4, 'service_orders', 'UPDATE', array['due_date'], 'due_date_changed'),
    (5, 'service_orders', 'UPDATE', array['assigned_technician'], 'technician_changed'),
    (6, 'service_orders', 'UPDATE', array['fault_description', 'customer_id', 'received_by',
      'received_at'], 'order_data_changed'),
    (7, 'devices', 'UPDATE', null, 'device_data_changed'),
    (8, 'customers', 'UPDATE', null, 'customer_data_changed'),
    (9, 'order_assignments', 'INSERT', null, 'technician_assigned'),
    (10, 'order_assignments', 'UPDATE', array['unassigned_at'], 'technician_unassigned'),
    (11, 'diagnostics', 'INSERT', null, 'diagnosis_recorded'),
    (12, 'work_logs', 'INSERT', null, 'work_logged'),
    (13, 'quality_checks', 'INSERT', null, 'quality_checked'),
    (14, 'order_releases', 'INSERT', null, 'order_released'),
    (15, 'documents', 'INSERT', null, 'document_issued'),
    (16, 'order_note_points', 'INSERT', null, 'note_point_added'),
    (17, 'order_note_points', 'UPDATE', array['withdrawn_at'], 'note_point_withdrawn'),
    (18, 'order_customer_messages', 'INSERT', null, 'customer_message_added'),
    (19, 'order_customer_messages', 'UPDATE', array['published_at'], 'customer_message_published'),
    (20, 'order_customer_messages', 'UPDATE', array['withdrawn_at'], 'customer_message_withdrawn')
  ) as e (position, entity, op, columns, name)
  where e.entity = p_table and e.op = p_op
    and (p_op <> 'UPDATE' or cardinality(p_changed) > 0)
    and (e.columns is null or e.columns && p_changed)
$$;

-- Zapis szkicu. Ten sam klucz i treść zwraca ten sam komunikat (ponowienie po błędzie sieci).
-- p_corrects_id: poprawiana wersja (musi być aktualna i niewycofana).
create function public.add_customer_message(
  p_order_id uuid, p_body text, p_corrects_id uuid, p_key uuid
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_status public.order_status;
  v_body text := btrim(coalesce(p_body, ''));
  v_existing public.order_customer_messages;
  v_id uuid;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  select * into v_existing from public.order_customer_messages m where m.request_key = p_key;
  if found then
    if (v_existing.order_id, v_existing.body, v_existing.corrects_id)
       is distinct from (p_order_id, v_body, p_corrects_id) then
      raise exception using errcode = 'SD002', message = 'Ten klucz został użyty z inną treścią.';
    end if;
    return v_existing.id;
  end if;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje komunikatów.';
  end if;
  if p_key is null or char_length(v_body) not between 1 and 600 then
    raise exception using errcode = 'SD002', message = 'Komunikat ma mieć od 1 do 600 znaków.';
  end if;
  if p_corrects_id is not null and not exists (
    select 1 from public.order_customer_messages m
    where m.id = p_corrects_id and m.order_id = p_order_id and m.withdrawn_at is null
      and not exists (select 1 from public.order_customer_messages c where c.corrects_id = m.id)) then
    raise exception using errcode = 'SD002', message = 'Tego komunikatu nie można poprawić.';
  end if;
  insert into public.order_customer_messages (order_id, body, corrects_id, request_key)
  values (p_order_id, v_body, p_corrects_id, p_key) returning id into v_id;
  return v_id;
end $$;
grant execute on function public.add_customer_message(uuid, text, uuid, uuid) to authenticated;

-- Publikacja szkicu. Opublikowana poprzednia wersja tego komunikatu zostaje wycofana.
create function public.publish_customer_message(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.order_customer_messages;
  v_status public.order_status;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select * into v_row from public.order_customer_messages m where m.id = p_id;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego komunikatu.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = v_row.order_id for update;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje zmian komunikatów.';
  end if;
  select * into v_row from public.order_customer_messages m where m.id = p_id for update;
  if v_row.withdrawn_at is not null or exists (
    select 1 from public.order_customer_messages c where c.corrects_id = v_row.id) then
    raise exception using errcode = 'SD002', message = 'Komunikat zmienił się. Odśwież stronę.';
  end if;
  if v_row.published_at is not null then
    return;
  end if;
  update public.order_customer_messages
  set published_at = clock_timestamp(), published_by = auth.uid() where id = p_id;
  update public.order_customer_messages
  set withdrawn_at = clock_timestamp(), withdrawn_by = auth.uid()
  where id = v_row.corrects_id and published_at is not null and withdrawn_at is null;
end $$;
grant execute on function public.publish_customer_message(uuid) to authenticated;

-- Wycofanie (także odrzucenie szkicu). Wiersz zostaje w historii; powtórne wycofanie nic nie zmienia.
create function public.withdraw_customer_message(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_order uuid;
  v_status public.order_status;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select m.order_id into v_order from public.order_customer_messages m where m.id = p_id;
  if v_order is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego komunikatu.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = v_order for update;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje zmian komunikatów.';
  end if;
  update public.order_customer_messages set withdrawn_at = clock_timestamp(), withdrawn_by = auth.uid()
  where id = p_id and withdrawn_at is null;
end $$;
grant execute on function public.withdraw_customer_message(uuid) to authenticated;

-- Wybór komunikatów do kopii dokumentu: print.messages = [uuid, ...] (opublikowane, niewycofane).
create or replace function private.print_selection(p_order_id uuid, p_print jsonb) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_steps jsonb := coalesce(p_print -> 'steps', '[]');
  v_diagnostic jsonb := p_print -> 'diagnostic';
  v_notes jsonb := coalesce(p_print -> 'notes', '[]');
  v_messages jsonb := coalesce(p_print -> 'messages', '[]');
  v_message_ids uuid[];
  v_message_texts jsonb;
  v_work jsonb;
  v_diagnosis jsonb := '{}';
  v_note jsonb;
  v_chosen uuid[];
  v_active uuid[];
  v_activities text[] := '{}';
  v_points jsonb;
  v_result jsonb := '[]';
begin
  if jsonb_typeof(coalesce(p_print, '{}')) <> 'object' or jsonb_typeof(v_steps) <> 'array'
     or jsonb_typeof(v_notes) <> 'array' or jsonb_typeof(v_messages) <> 'array' then
    raise exception using errcode = 'SD002', message = 'Błędny wybór treści wydruku.';
  end if;

  -- Kolejność prac: data pierwszej wersji wpisu, nie ostatniej korekty.
  with recursive chain as (
    select w.id, w.created_at as started from public.work_logs w
    where w.order_id = p_order_id and w.corrects_id is null
    union all
    select w.id, c.started from public.work_logs w join chain c on w.corrects_id = c.id
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'activity', w.activity,
      'description', case when (s.value ->> 'note')::boolean then w.description end,
      'minutes', case when (s.value ->> 'time')::boolean then w.minutes end))
    order by c.started, w.id), '[]')
  into v_work
  from jsonb_array_elements(v_steps) s
  join public.work_logs w on w.id = (s.value ->> 'id')::uuid
  join chain c on c.id = w.id
  where not exists (select 1 from public.work_logs n where n.corrects_id = w.id);

  if jsonb_array_length(v_work) <> jsonb_array_length(v_steps)
     or (select count(distinct s.value ->> 'id') from jsonb_array_elements(v_steps) s)
        <> jsonb_array_length(v_steps) then
    raise exception using errcode = 'SD002', message = 'Wpisy dziennika zmieniły się.';
  end if;

  if jsonb_typeof(v_diagnostic) = 'object' then
    select jsonb_strip_nulls(jsonb_build_object(
      'findings', case when (v_diagnostic ->> 'findings')::boolean then nullif(d.findings, '') end,
      'recommendations',
        case when (v_diagnostic ->> 'recommendations')::boolean then nullif(d.recommendations, '') end))
    into v_diagnosis
    from public.diagnostics d
    where d.id = (v_diagnostic ->> 'id')::uuid and d.id = (
      select l.id from public.diagnostics l where l.order_id = p_order_id
      order by l.created_at desc limit 1);
    if v_diagnosis is null then
      raise exception using errcode = 'SD002', message = 'Jest nowszy raport diagnostyczny.';
    end if;
  end if;

  for v_note in select * from jsonb_array_elements(v_notes) loop
    if jsonb_typeof(v_note -> 'points') <> 'array' or jsonb_array_length(v_note -> 'points') = 0
       or (v_note ->> 'activity') = any (v_activities) then
      raise exception using errcode = 'SD002', message = 'Błędny wybór notatek.';
    end if;
    v_activities := v_activities || (v_note ->> 'activity');
    select array_agg(distinct x::uuid) into v_chosen
    from jsonb_array_elements_text(v_note -> 'points') x;
    select coalesce(array_agg(n.id), '{}') into v_active from public.order_note_points n
    where n.order_id = p_order_id and n.activity = (v_note ->> 'activity')::public.work_activity
      and n.withdrawn_at is null;
    -- Wybrany zbiór ma być dokładnie zbiorem niewycofanych punktów tej czynności (bez powtórzeń).
    if jsonb_array_length(v_note -> 'points') <> cardinality(v_chosen)
       or not (v_chosen <@ v_active and v_active <@ v_chosen) then
      raise exception using errcode = 'SD002', message = 'Notatka zmieniła się. Odśwież stronę.';
    end if;
    select jsonb_agg(n.body order by n.created_at, n.id) into v_points
    from public.order_note_points n
    where n.order_id = p_order_id and n.activity = (v_note ->> 'activity')::public.work_activity
      and n.withdrawn_at is null;
    v_result := v_result || jsonb_build_object('activity', v_note ->> 'activity', 'points', v_points);
  end loop;

  -- Komunikaty dla klienta: tylko opublikowane, niewycofane, z tego zlecenia, bez powtórzeń.
  if jsonb_array_length(v_messages) > 0 then
    select array_agg(x::uuid) into v_message_ids from jsonb_array_elements_text(v_messages) x;
    if (select count(distinct m) from unnest(v_message_ids) m) <> cardinality(v_message_ids) then
      raise exception using errcode = 'SD002', message = 'Błędny wybór komunikatów.';
    end if;
    select jsonb_agg(m.body order by m.created_at, m.id) into v_message_texts
    from public.order_customer_messages m
    where m.id = any (v_message_ids) and m.order_id = p_order_id
      and m.published_at is not null and m.withdrawn_at is null;
    if v_message_texts is null or jsonb_array_length(v_message_texts) <> cardinality(v_message_ids) then
      raise exception using errcode = 'SD002', message = 'Komunikat zmienił się. Odśwież stronę.';
    end if;
  end if;

  -- `print` to sam wybór (identyfikatory i znaczniki), podpowiedź dla następnej wersji.
  return jsonb_build_object('print', coalesce(p_print, '{}'), 'work', v_work,
    'diagnosis', v_diagnosis)
    || case when jsonb_array_length(v_result) > 0 then jsonb_build_object('notes', v_result)
         else '{}'::jsonb end
    || case when v_message_texts is not null then jsonb_build_object('messages', v_message_texts)
         else '{}'::jsonb end;
end $$;
revoke execute on function private.print_selection(uuid, jsonb) from public, anon, authenticated;

-- D37: powód zwrotu dla klienta to osobny tekst, nie wewnętrzna notatka zmiany statusu.
alter table public.order_releases
  add column customer_reason text
  check (customer_reason is null or (customer_reason = btrim(customer_reason)
    and char_length(customer_reason) between 1 and 300));

create or replace function private.document_snapshot(p_order_id uuid, p_type public.document_type)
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
      select r.customer_reason from public.order_releases r
      where r.order_id = o.id and p_type = 'release' and o.status in ('cancelled', 'uneconomical')))
  from public.service_orders o
  join public.customers c on c.id = o.customer_id
  join public.employees receiver on receiver.id = o.received_by
  left join public.devices d on d.order_id = o.id
  where o.id = p_order_id
$$;
revoke execute on function private.document_snapshot(uuid, public.document_type)
  from public, anon, authenticated;

create or replace function public.release_order(p_order_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_recipient text := btrim(coalesce(p_payload ->> 'recipient_name', ''));
  v_reason text := nullif(btrim(coalesce(p_payload ->> 'customer_reason', '')), '');
  v_returned text[];
begin
  if v_actor is null or not private.is_staff() then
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
  if char_length(coalesce(v_reason, '')) > 300 then
    raise exception using errcode = 'SD002', message = 'Powód zwrotu ma najwyżej 300 znaków.';
  end if;
  v_returned := array(
    select jsonb_array_elements_text(coalesce(p_payload -> 'returned_accessories', '[]')));
  if not v_returned <@ coalesce(
      (select d.accessories from public.devices d where d.order_id = p_order_id), '{}') then
    raise exception using errcode = 'SD002', message = 'Tego akcesorium nie przyjęto.';
  end if;

  -- Powód dla klienta ma sens tylko przy zwrocie; przy zwykłym wydaniu go nie zapisujemy.
  insert into public.order_releases (order_id, employee_id, recipient_name, returned_accessories,
    returned_other, notes, customer_reason, actor_id)
  values (p_order_id, (p_payload ->> 'employee_id')::uuid, v_recipient, v_returned,
    coalesce((p_payload ->> 'returned_other')::boolean, false),
    nullif(btrim(coalesce(p_payload ->> 'notes', '')), ''),
    case when v_status = 'ready_for_pickup' then null else v_reason end, v_actor);

  if v_status = 'ready_for_pickup' then
    update public.service_orders set status = 'completed' where id = p_order_id;
    insert into public.order_status_history (order_id, from_status, to_status, actor_id)
    values (p_order_id, v_status, 'completed', v_actor);
  end if;
  return public.issue_document(p_order_id, 'release', p_payload -> 'print');
end $$;

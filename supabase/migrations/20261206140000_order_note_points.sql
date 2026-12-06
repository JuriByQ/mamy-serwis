-- ServiceDesk 2.0, E2 (U4): punkty notatki wewnętrznej, osobno dla każdej czynności.
-- Tylko dopisywanie i jednorazowe wycofanie. Zapis wyłącznie funkcjami; treść nie trafia do audytu.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone (zamknięte zlecenie, zła treść, klucz użyty z inną treścią).

create table public.order_note_points (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  activity public.work_activity not null,
  body text not null check (body = btrim(body) and char_length(body) between 1 and 300),
  request_key uuid not null unique,
  created_at timestamptz not null default clock_timestamp(),
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  withdrawn_at timestamptz,
  withdrawn_by uuid references auth.users on delete restrict,
  constraint order_note_points_withdrawn check ((withdrawn_at is null) = (withdrawn_by is null))
);
create index order_note_points_order on public.order_note_points (order_id, activity, created_at);

-- Zmiana dozwolona tylko raz: ustawienie wycofania. Reszta jest niezmienna, usuwanie zablokowane.
create function private.guard_note_point() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.withdrawn_at is null and new.withdrawn_at is not null
     and (new.id, new.order_id, new.activity, new.body, new.request_key, new.created_at, new.actor_id)
       is not distinct from
         (old.id, old.order_id, old.activity, old.body, old.request_key, old.created_at, old.actor_id) then
    return new;
  end if;
  raise exception 'Punktu notatki nie można zmieniać ani usuwać.';
end $$;
create trigger guard_note_point before update or delete on public.order_note_points
  for each row execute function private.guard_note_point();
create trigger guard_note_point_truncate before truncate on public.order_note_points
  for each statement execute function private.reject_change();
create trigger write_audit after insert or update or delete on public.order_note_points
  for each row execute function private.write_audit();

alter table public.order_note_points enable row level security;
revoke all on public.order_note_points from anon, authenticated;
grant select on public.order_note_points to authenticated;
create policy staff_select on public.order_note_points for select to authenticated
  using ((select private.is_staff()));

-- Nowe zdarzenia audytu (reszta bez zmian względem E1a). Treść punktu nie ma wartości w audycie.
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
    (17, 'order_note_points', 'UPDATE', array['withdrawn_at'], 'note_point_withdrawn')
  ) as e (position, entity, op, columns, name)
  where e.entity = p_table and e.op = p_op
    and (p_op <> 'UPDATE' or cardinality(p_changed) > 0)
    and (e.columns is null or e.columns && p_changed)
$$;

-- Dopisanie punktu. Ten sam klucz i treść zwraca ten sam punkt (ponowienie po błędzie sieci).
create function public.add_note_point(
  p_order_id uuid, p_activity public.work_activity, p_body text, p_key uuid
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_status public.order_status;
  v_body text := btrim(coalesce(p_body, ''));
  v_existing public.order_note_points;
  v_id uuid;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  -- Blokada zlecenia porządkuje punkty i chroni przed zamknięciem w trakcie zapisu.
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  select * into v_existing from public.order_note_points n where n.request_key = p_key;
  if found then
    if (v_existing.order_id, v_existing.activity, v_existing.body)
       is distinct from (p_order_id, p_activity, v_body) then
      raise exception using errcode = 'SD002', message = 'Ten klucz został użyty z inną treścią.';
    end if;
    return v_existing.id;
  end if;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje notatek.';
  end if;
  if p_activity is null or p_key is null or char_length(v_body) not between 1 and 300 then
    raise exception using errcode = 'SD002', message = 'Punkt notatki ma mieć od 1 do 300 znaków.';
  end if;
  insert into public.order_note_points (order_id, activity, body, request_key)
  values (p_order_id, p_activity, v_body, p_key) returning id into v_id;
  return v_id;
end $$;
grant execute on function public.add_note_point(uuid, public.work_activity, text, uuid) to authenticated;

-- Wycofanie punktu (zostaje w historii). Powtórne wycofanie niczego nie zmienia.
create function public.withdraw_note_point(p_point_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_order uuid;
  v_status public.order_status;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select n.order_id into v_order from public.order_note_points n where n.id = p_point_id;
  if v_order is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego punktu.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = v_order for update;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje zmian notatek.';
  end if;
  update public.order_note_points set withdrawn_at = clock_timestamp(), withdrawn_by = auth.uid()
  where id = p_point_id and withdrawn_at is null;
end $$;
grant execute on function public.withdraw_note_point(uuid) to authenticated;

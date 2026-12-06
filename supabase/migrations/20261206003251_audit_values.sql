-- ServiceDesk 2.0, E1a (D35): nazwane zdarzenia i wartości w audycie, osobna anonimizowalna
-- historia danych klienta, monotoniczny czas historii statusów. Migracja addytywna.

alter table public.audit_logs add column events text[] not null default '{}';

-- Wartości trafiają do niezmiennego audytu tylko z tej listy. Dane osobowe i wolny tekst
-- (klient, nazwisko pracownika, numer seryjny, uwagi, opisy, uzasadnienia) są poza nią.
-- Nowa kolumna domyślnie zapisuje się samą nazwą.
create function private.audited_values(p_table text) returns text[]
language sql immutable set search_path = ''
as $$
  select case p_table
    when 'service_orders' then array['status', 'priority', 'due_date', 'assigned_technician',
      'received_by', 'customer_id', 'received_at']
    when 'devices' then array['type', 'producer', 'model', 'operating_system', 'cpu', 'gpu',
      'motherboard', 'ram', 'psu', 'disk', 'powers_on', 'has_access_lock', 'access_data_provided',
      'data_policy', 'damage', 'accessories']
    when 'employees' then array['is_active']
    when 'service_catalog' then array['code', 'name', 'is_active']
    when 'order_services' then array['service_id']
    when 'order_parts' then array['position', 'category', 'name', 'quantity', 'supplied_by', 'unit_price']
    when 'order_assignments' then array['employee_id', 'unassigned_at']
    when 'work_timers' then array['elapsed_seconds', 'running_since', 'closed_at', 'work_log_id']
    else '{}'::text[]
  end
$$;

-- Zdarzenia timera, SLA, publikacji i usunięcia dojdą w swoich etapach.
create function private.audit_events(p_table text, p_op text, p_changed text[]) returns text[]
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
    (15, 'documents', 'INSERT', null, 'document_issued')
  ) as e (position, entity, op, columns, name)
  where e.entity = p_table and e.op = p_op
    and (p_op <> 'UPDATE' or cardinality(p_changed) > 0)
    and (e.columns is null or e.columns && p_changed)
$$;

-- `action` i `details.columns` jak dotąd; dochodzą `events` i `details.changes`.
create or replace function private.write_audit() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  new_row jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  old_row jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  changed text[] := '{}';
  v_changes jsonb := '{}';
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}') into changed
    from jsonb_each(new_row) n where n.value is distinct from old_row -> n.key;
    select coalesce(jsonb_object_agg(c, jsonb_build_object('old', old_row -> c, 'new', new_row -> c)), '{}')
    into v_changes
    from unnest(changed) c where c = any (private.audited_values(tg_table_name));
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details, events)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(new_row, old_row) ->> 'id',
          jsonb_build_object('columns', to_jsonb(changed), 'changes', v_changes),
          private.audit_events(tg_table_name, tg_op, array_remove(changed, 'updated_at')));
  return null;
end $$;

-- Historia danych klienta ------------------------------------------------------

create table public.customer_history (
  id bigint generated always as identity primary key,
  customer_id uuid not null references public.customers on delete restrict,
  actor_id uuid,
  changes jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  anonymized_at timestamptz
);
create index customer_history_customer on public.customer_history (customer_id);

create function private.write_customer_history() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_changes jsonb;
begin
  select jsonb_object_agg(n.key, jsonb_build_object('old', to_jsonb(old) -> n.key, 'new', n.value))
  into v_changes
  from jsonb_each(to_jsonb(new)) n
  where n.key in ('first_name', 'last_name', 'phone', 'phone_normalized', 'email', 'notes')
    and n.value is distinct from to_jsonb(old) -> n.key;
  if v_changes is not null then
    insert into public.customer_history (customer_id, actor_id, changes)
    values (new.id, auth.uid(), v_changes);
  end if;
  return null;
end $$;
create trigger write_customer_history after update on public.customers
  for each row execute function private.write_customer_history();

-- Jedyna dozwolona zmiana: anonimizacja, czyli zostają nazwy pól bez wartości.
create function private.redacted(p_changes jsonb) returns jsonb
language sql immutable set search_path = ''
as $$ select coalesce(jsonb_object_agg(k, null), '{}') from jsonb_object_keys(p_changes) k $$;

create function private.guard_customer_history() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.anonymized_at is null and new.anonymized_at is not null
     and new.changes = private.redacted(old.changes)
     and (to_jsonb(new) - array['changes', 'anonymized_at'])
       = (to_jsonb(old) - array['changes', 'anonymized_at']) then
    return new;
  end if;
  raise exception 'Historię klienta można tylko zanonimizować.';
end $$;
create trigger guard_customer_history before update or delete on public.customer_history
  for each row execute function private.guard_customer_history();
create trigger guard_customer_history_truncate before truncate on public.customer_history
  for each statement execute function private.reject_change();

-- Dla właściciela bazy (SQL Editor). Przycisk w aplikacji i anonimizacja samej kartoteki
-- czekają na D17. Zwraca liczbę zanonimizowanych wpisów.
create function private.anonymize_customer_history(p_customer_id uuid) returns integer
language plpgsql set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.customer_history
  set changes = private.redacted(changes), anonymized_at = clock_timestamp()
  where customer_id = p_customer_id and anonymized_at is null;
  get diagnostics v_count = row_count;
  if v_count > 0 then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, events)
    values (auth.uid(), 'update', 'customer_history', p_customer_id::text,
            array['customer_history_anonymized']);
  end if;
  return v_count;
end $$;

alter table public.customer_history enable row level security;
revoke all on public.customer_history from anon, authenticated;
grant select on public.customer_history to authenticated;
create policy admin_select on public.customer_history for select to authenticated
  using ((select private.is_admin()));

-- Czas historii statusów --------------------------------------------------------

-- Zwykle zostaje czas transakcji. Gdy transakcja czekała na blokadę zlecenia i zaczęła się
-- przed poprzednim wpisem, dostaje czas zegara, zawsze późniejszy (potrzebne dla SLA).
create function private.order_history_time() returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_last timestamptz;
begin
  select max(h.created_at) into v_last from public.order_status_history h
  where h.order_id = new.order_id;
  if v_last >= new.created_at then
    new.created_at := greatest(clock_timestamp(), v_last + interval '1 microsecond');
  end if;
  return new;
end $$;
create trigger history_time before insert on public.order_status_history
  for each row execute function private.order_history_time();

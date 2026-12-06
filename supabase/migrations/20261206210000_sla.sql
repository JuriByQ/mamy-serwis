-- ServiceDesk 2.0, E5: SLA. Pauzy (D28), limity bez wartości, widok trzech czasów.
-- Czas kalendarzowy 24/7. Start: `received_at`. Pauza tylko w `waiting_customer` i
-- `waiting_parts`. Koniec SLA: pierwsze `ready_for_pickup`, `cancelled` lub `uneconomical`.
-- Pauzy powstają z wpisów `order_status_history` (każda zmiana statusu, kontrola jakości i
-- wydanie już tam trafiają), więc czas pauzy jest dokładnie czasem wpisu historii.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone.

create table public.order_sla_pauses (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.service_orders on delete restrict,
  pause_reason public.order_status not null
    check (pause_reason in ('waiting_customer', 'waiting_parts')),
  paused_at timestamptz not null,
  resumed_at timestamptz,
  created_by uuid not null references auth.users on delete restrict,
  resumed_by uuid references auth.users on delete restrict,
  created_at timestamptz not null default now(),
  check (resumed_at is null or resumed_at >= paused_at),
  check ((resumed_at is null) = (resumed_by is null))
);
create index order_sla_pauses_order on public.order_sla_pauses (order_id);
-- Jedna otwarta pauza na zlecenie: równoczesne zmiany nie policzą czasu podwójnie.
create unique index order_sla_pauses_one_open on public.order_sla_pauses (order_id)
  where resumed_at is null;

-- Jedyna zmiana: zamknięcie otwartej pauzy. Bez usuwania.
create function private.guard_sla_pause() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.resumed_at is null and new.resumed_at is not null
     and (to_jsonb(new) - array['resumed_at', 'resumed_by'])
       = (to_jsonb(old) - array['resumed_at', 'resumed_by']) then
    return new;
  end if;
  raise exception 'Tabela %: wpisów nie można zmieniać ani usuwać (%).', tg_table_name, tg_op;
end $$;
create trigger guard_sla_pause before update or delete on public.order_sla_pauses
  for each row execute function private.guard_sla_pause();
create trigger guard_sla_pause_truncate before truncate on public.order_sla_pauses
  for each statement execute function private.reject_change();

create function private.track_sla_pause() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  update public.order_sla_pauses
  set resumed_at = new.created_at, resumed_by = new.actor_id
  where order_id = new.order_id and resumed_at is null;
  if new.to_status in ('waiting_customer', 'waiting_parts') then
    insert into public.order_sla_pauses (order_id, pause_reason, paused_at, created_by)
    values (new.order_id, new.to_status, new.created_at, new.actor_id);
  end if;
  return null;
end $$;
create trigger track_sla_pause after insert on public.order_status_history
  for each row execute function private.track_sla_pause();

-- Uzupełnienie z historii: pauza trwa do następnego wpisu historii zlecenia.
-- Pauza trwającego statusu zostaje otwarta.
insert into public.order_sla_pauses (order_id, pause_reason, paused_at, resumed_at, created_by, resumed_by)
select h.order_id, h.to_status, h.created_at, n.created_at, h.actor_id, n.actor_id
from public.order_status_history h
left join lateral (
  select x.created_at, x.actor_id from public.order_status_history x
  where x.order_id = h.order_id and x.id > h.id order by x.id limit 1) n on true
where h.to_status in ('waiting_customer', 'waiting_parts')
order by h.id;

-- Limity (godziny kalendarzowe). Wartości ustala admin; do tego czasu brak przekroczeń.
create table public.sla_limits (
  id smallint generated always as identity primary key,
  priority public.order_priority not null unique,
  limit_hours integer check (limit_hours is null or limit_hours between 1 and 8760),
  updated_by uuid references auth.users on delete restrict,
  updated_at timestamptz not null default now()
);
insert into public.sla_limits (priority) values ('normal'), ('high'), ('urgent');

create trigger write_audit after update on public.sla_limits
  for each row execute function private.write_audit();
create trigger write_audit after insert or update on public.order_sla_pauses
  for each row execute function private.write_audit();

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
    (20, 'order_customer_messages', 'UPDATE', array['withdrawn_at'], 'customer_message_withdrawn'),
    (21, 'templates', 'INSERT', null, 'template_created'),
    (22, 'templates', 'UPDATE', array['name', 'body', 'category_id', 'visibility'], 'template_changed'),
    (23, 'templates', 'UPDATE', array['is_active'], 'template_active_changed'),
    (24, 'service_orders', 'UPDATE', array['deleted_at'], 'order_deleted'),
    (25, 'service_orders', 'UPDATE', array['restored_at'], 'order_restored'),
    (26, 'order_sla_pauses', 'INSERT', null, 'sla_paused'),
    (27, 'order_sla_pauses', 'UPDATE', array['resumed_at'], 'sla_resumed'),
    (28, 'sla_limits', 'UPDATE', array['limit_hours'], 'sla_limit_changed')
  ) as e (position, entity, op, columns, name)
  where e.entity = p_table and e.op = p_op
    and (p_op <> 'UPDATE' or cardinality(p_changed) > 0)
    and (e.columns is null or e.columns && p_changed)
    and not (e.name = 'order_deleted' and 'restored_at' = any (p_changed))
$$;

create or replace function private.audited_values(p_table text) returns text[]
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
    when 'order_sla_pauses' then array['pause_reason', 'paused_at', 'resumed_at']
    when 'sla_limits' then array['priority', 'limit_hours']
    else '{}'::text[]
  end
$$;

alter table public.order_sla_pauses enable row level security;
alter table public.sla_limits enable row level security;
revoke all on public.order_sla_pauses, public.sla_limits from anon, authenticated;
grant select on public.order_sla_pauses, public.sla_limits to authenticated;
create policy staff_select on public.order_sla_pauses for select to authenticated
  using ((select private.is_staff()));
create policy staff_select on public.sla_limits for select to authenticated
  using ((select private.is_staff()));

-- Zmiana limitu: tylko admin. NULL czyści limit.
create function public.set_sla_limit(p_priority public.order_priority, p_hours integer)
returns void
language plpgsql security definer set search_path = ''
as $$ begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  if p_hours is not null and p_hours not between 1 and 8760 then
    raise exception using errcode = 'SD002', message = 'Limit: od 1 do 8760 godzin.';
  end if;
  update public.sla_limits
  set limit_hours = p_hours, updated_by = auth.uid(), updated_at = now()
  where priority = p_priority;
end $$;
revoke execute on function public.set_sla_limit(public.order_priority, integer) from public, anon;
grant execute on function public.set_sla_limit(public.order_priority, integer) to authenticated;

-- Trzy czasy zlecenia, osobno (nie wolno ich mieszać):
--   calendar_seconds: od przyjęcia do wydania (albo do teraz),
--   work_seconds: suma wpisów dziennika pracy (poprawiony wpis liczony raz),
--   sla_seconds: od przyjęcia do końca SLA bez pauz.
-- Limit i przekroczenie tylko, gdy limit dla priorytetu jest ustalony.
create view public.order_times with (security_invoker = true) as
select o.id as order_id, o.priority, o.received_at,
  t.sla_end, t.closed_at,
  extract(epoch from (coalesce(t.closed_at, now()) - o.received_at))::bigint as calendar_seconds,
  coalesce(w.seconds, 0)::bigint as work_seconds,
  p.paused_seconds,
  greatest(0, extract(epoch from (coalesce(t.sla_end, now()) - o.received_at))::bigint
    - p.paused_seconds) as sla_seconds,
  t.sla_end is null as sla_running,
  p.open_reason as paused_reason,
  l.limit_hours * 3600 as limit_seconds,
  case when l.limit_hours is null then null
    else greatest(0, extract(epoch from (coalesce(t.sla_end, now()) - o.received_at))::bigint
      - p.paused_seconds) > l.limit_hours * 3600 end as sla_breached
from public.service_orders o
cross join lateral (
  select
    min(h.created_at) filter (where h.to_status in ('ready_for_pickup', 'cancelled', 'uneconomical')) as sla_end,
    min(h.created_at) filter (where h.to_status in ('completed', 'cancelled', 'uneconomical')) as closed_at
  from public.order_status_history h where h.order_id = o.id) t
cross join lateral (
  select coalesce(sum(extract(epoch from (coalesce(x.resumed_at, now()) - x.paused_at))), 0)::bigint
      as paused_seconds,
    max(x.pause_reason::text) filter (where x.resumed_at is null) as open_reason
  from public.order_sla_pauses x where x.order_id = o.id) p
left join lateral (
  select sum(c.minutes) * 60 as seconds from public.work_logs c
  where c.order_id = o.id
    and not exists (select 1 from public.work_logs n where n.corrects_id = c.id)) w on true
left join public.sla_limits l on l.priority = o.priority;
grant select on public.order_times to authenticated;

-- ServiceDesk 2.0, E6: sesje pracy (D30, D31).
-- `work_timers` zostaje sesją (technik, zlecenie, czynność), a aktywne odcinki to segmenty.
-- Jeden trwający segment na technika we wszystkich zleceniach pilnuje unikalny indeks, więc
-- reguła działa także przy równoczesnych próbach. Różni technicy mogą mierzyć to samo zlecenie.
-- Czas bez stopera to ręczny czas z uzasadnieniem; zmiana zmierzonego czasu też.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone, SD005 otwarty pomiar,
-- SD007 technik ma trwający pomiar gdzie indziej.

-- Segmenty ----------------------------------------------------------------------

create table public.work_timer_segments (
  id bigint generated always as identity primary key,
  timer_id uuid not null references public.work_timers on delete restrict,
  employee_id uuid not null references public.employees on delete restrict,
  started_at timestamptz not null,
  ended_at timestamptz,
  -- `historical`: czas sprzed segmentów, zapisany jako jeden odcinek.
  source text not null default 'timer' check (source in ('timer', 'historical')),
  created_at timestamptz not null default clock_timestamp(),
  check (ended_at is null or ended_at >= started_at)
);
create index work_timer_segments_timer on public.work_timer_segments (timer_id);

-- Dotychczasowe pomiary: najwyżej jeden trwający na technika (D30). Starsze wstrzymujemy.
update public.work_timers t
set elapsed_seconds = t.elapsed_seconds + round(extract(epoch from clock_timestamp() - t.running_since)),
    running_since = null
from (
  select id, row_number() over (partition by employee_id order by running_since desc, id) as rn
  from public.work_timers where running_since is not null and closed_at is null) r
where t.id = r.id and r.rn > 1;

-- Suma sekund sprzed segmentów to jeden odcinek historyczny; trwający pomiar dostaje otwarty.
insert into public.work_timer_segments (timer_id, employee_id, started_at, ended_at, source)
select t.id, t.employee_id, t.created_at, t.created_at + make_interval(secs => t.elapsed_seconds),
  'historical'
from public.work_timers t where t.elapsed_seconds > 0;
insert into public.work_timer_segments (timer_id, employee_id, started_at)
select t.id, t.employee_id, t.running_since from public.work_timers t
where t.running_since is not null;

create unique index work_timer_segments_one_running_per_employee
  on public.work_timer_segments (employee_id) where ended_at is null;
create unique index work_timer_segments_one_running_per_timer
  on public.work_timer_segments (timer_id) where ended_at is null;

-- Sesja jest jedna na technika, zlecenie i czynność (dawniej na zlecenie i czynność).
drop index public.work_timers_open;
create unique index work_timers_open on public.work_timers (order_id, activity, employee_id)
  where closed_at is null;

-- Jedyna zmiana: zamknięcie trwającego segmentu. Bez usuwania.
create function private.guard_timer_segment() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.ended_at is null and new.ended_at is not null
     and (to_jsonb(new) - 'ended_at') = (to_jsonb(old) - 'ended_at') then
    return new;
  end if;
  raise exception 'Tabela %: wpisów nie można zmieniać ani usuwać (%).', tg_table_name, tg_op;
end $$;
create trigger guard_timer_segment before update or delete on public.work_timer_segments
  for each row execute function private.guard_timer_segment();
create trigger guard_timer_segment_truncate before truncate on public.work_timer_segments
  for each statement execute function private.reject_change();

alter table public.work_timer_segments enable row level security;
revoke all on public.work_timer_segments from anon, authenticated;
grant select on public.work_timer_segments to authenticated;
create policy staff_select on public.work_timer_segments for select to authenticated
  using ((select private.is_staff()));

-- Czas ręczny i korekty --------------------------------------------------------

alter table public.work_logs
  add column time_source text not null default 'manual' check (time_source in ('timer', 'manual')),
  add column time_reason text check (time_reason is null or char_length(time_reason) between 1 and 500);

-- Zdarzenia stopera i korekt czasu w audycie (START, PAUZA, WZNÓW, ZAKOŃCZ, korekta).
create function private.audit_timer_event(
  p_entity text, p_id text, p_event text, p_details jsonb default '{}') returns void
language sql security definer set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details, events)
  values (auth.uid(), 'update', p_entity, p_id, p_details, array[p_event])
$$;

-- Wpis dziennika. `p_source` = 'timer' tylko z `finish_timer`; `p_measured` to zmierzone minuty.
create function private.insert_work_log(
  p_order_id uuid, p_payload jsonb, p_source text, p_measured integer default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_employee uuid := (p_payload ->> 'employee_id')::uuid;
  v_activity public.work_activity := (p_payload ->> 'activity')::public.work_activity;
  v_description text := btrim(coalesce(p_payload ->> 'description', ''));
  v_minutes integer := (p_payload ->> 'minutes')::integer;
  v_corrects uuid := (p_payload ->> 'corrects_id')::uuid;
  v_reason text := nullif(btrim(coalesce(p_payload ->> 'time_reason', '')), '');
  v_prev_minutes integer;
  v_prev_source text;
  v_changed boolean := false;
  v_from integer;
  v_source text := p_source;
  v_id uuid;
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  perform private.require_performer(v_employee);
  -- Blokada zlecenia porządkuje wpisy i chroni przed zamknięciem w trakcie zapisu.
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje wpisów.';
  end if;
  if v_employee is null or v_activity is null or v_description = '' or v_minutes <= 0 then
    raise exception using errcode = 'SD002', message = 'Niepełny wpis.';
  end if;
  if v_reason is not null and char_length(v_reason) > 500 then
    raise exception using errcode = 'SD002', message = 'Uzasadnienie: do 500 znaków.';
  end if;
  -- Poprawia się tylko aktualną wersję wpisu, więc łańcuch korekt się nie rozgałęzia.
  if v_corrects is not null and not exists (
    select 1 from public.work_logs w
    where w.id = v_corrects and w.order_id = p_order_id
      and not exists (select 1 from public.work_logs c where c.corrects_id = w.id)) then
    raise exception using errcode = 'SD002', message = 'Tego wpisu nie można poprawić.';
  end if;

  if p_source = 'timer' then
    -- Zmiana zmierzonego czasu wymaga uzasadnienia.
    if v_minutes is distinct from p_measured then
      v_changed := true;
      v_from := p_measured;
    end if;
  elsif v_corrects is not null then
    select w.minutes, w.time_source into v_prev_minutes, v_prev_source
    from public.work_logs w where w.id = v_corrects;
    if v_minutes is distinct from v_prev_minutes then
      v_changed := true;
      v_from := v_prev_minutes;
    else
      -- Poprawka samego opisu nie zmienia pochodzenia czasu.
      v_source := v_prev_source;
      v_reason := null;
    end if;
  elsif v_minutes is not null then
    v_changed := true;
  end if;
  if v_changed and v_minutes is not null and v_reason is null then
    raise exception using errcode = 'SD002',
      message = case when p_source = 'timer' then 'Zmiana zmierzonego czasu wymaga uzasadnienia.'
                     else 'Czas wpisany ręcznie wymaga uzasadnienia.' end;
  end if;
  if not v_changed or v_minutes is null then
    v_reason := case when v_source = 'timer' then null else v_reason end;
  end if;
  if v_minutes is null then v_reason := null; end if;

  insert into public.work_logs (order_id, employee_id, activity, description, minutes,
    corrects_id, actor_id, created_at, time_source, time_reason)
  values (p_order_id, v_employee, v_activity, v_description, v_minutes, v_corrects, v_actor,
    clock_timestamp(), v_source, v_reason)
  returning id into v_id;
  -- Korekta czasu zostawia ślad w audycie (D31): z jakiej wartości na jaką.
  if v_changed and (v_corrects is not null or p_source = 'timer') then
    perform private.audit_timer_event('work_logs', v_id::text, 'time_corrected',
      jsonb_build_object('from_minutes', v_from, 'to_minutes', v_minutes));
  end if;
  return v_id;
end $$;

create or replace function public.record_work_log(p_order_id uuid, p_payload jsonb)
returns uuid
language sql security definer set search_path = ''
as $$ select private.insert_work_log(p_order_id, p_payload, 'manual') $$;

-- Stoper -------------------------------------------------------------------------

create function private.running_elsewhere(p_employee uuid) returns text
language sql stable security definer set search_path = ''
as $$
  select o.order_number from public.work_timer_segments s
  join public.work_timers t on t.id = s.timer_id
  join public.service_orders o on o.id = t.order_id
  where s.employee_id = p_employee and s.ended_at is null
  limit 1
$$;

-- START albo WZNÓW. Ponowne kliknięcie na trwającym pomiarze nic nie zmienia.
create or replace function public.start_timer(
  p_order_id uuid, p_activity public.work_activity, p_employee_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_timer public.work_timers;
  v_id uuid;
  v_now timestamptz := clock_timestamp();
  v_other text;
begin
  perform private.open_order_for_timer(p_order_id);
  perform private.require_performer(p_employee_id);
  if p_activity is null then
    raise exception using errcode = 'SD002', message = 'Wybierz krok.';
  end if;
  if p_employee_id is null then
    raise exception using errcode = 'SD002', message = 'Wybierz technika.';
  end if;
  select * into v_timer from public.work_timers t
  where t.order_id = p_order_id and t.activity = p_activity and t.employee_id = p_employee_id
    and t.closed_at is null for update;
  if found and v_timer.running_since is not null then
    return v_timer.id;
  end if;
  -- D30: jeden trwający pomiar na technika we wszystkich zleceniach.
  v_other := private.running_elsewhere(p_employee_id);
  if v_other is not null then
    raise exception using errcode = 'SD007',
      message = format('Technik ma trwający pomiar w zleceniu %s.', v_other);
  end if;
  begin
    if found then
      v_id := v_timer.id;
      update public.work_timers set running_since = v_now where id = v_id;
    else
      insert into public.work_timers (order_id, employee_id, activity, running_since)
      values (p_order_id, p_employee_id, p_activity, v_now) returning id into v_id;
    end if;
    insert into public.work_timer_segments (timer_id, employee_id, started_at)
    values (v_id, p_employee_id, v_now);
  exception when unique_violation then
    -- Równoczesny start tego samego technika w innym zleceniu.
    v_other := private.running_elsewhere(p_employee_id);
    if v_other is null then
      raise exception using errcode = 'SD002', message = 'Pomiar zmienił się w międzyczasie.';
    end if;
    raise exception using errcode = 'SD007',
      message = format('Technik ma trwający pomiar w zleceniu %s.', v_other);
  end;
  perform private.audit_timer_event('work_timers', v_id::text,
    case when v_timer.id is null then 'timer_started' else 'timer_resumed' end);
  return v_id;
end $$;

-- PAUZA: zamyka trwający segment i dolicza jego czas.
create or replace function public.pause_timer(p_timer_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_timer public.work_timers;
  v_now timestamptz := clock_timestamp();
begin
  v_timer := private.lock_timer(p_timer_id);
  if v_timer.running_since is null then
    return;
  end if;
  update public.work_timer_segments set ended_at = v_now
  where timer_id = p_timer_id and ended_at is null;
  update public.work_timers set
    elapsed_seconds = elapsed_seconds + round(extract(epoch from v_now - running_since)),
    running_since = null
  where id = p_timer_id;
  perform private.audit_timer_event('work_timers', p_timer_id::text, 'timer_paused');
end $$;

-- ZAKOŃCZ: wpis w dzienniku ze zmierzonym czasem. Inny czas wymaga uzasadnienia.
create or replace function public.finish_timer(p_timer_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_timer public.work_timers;
  v_seconds integer;
  v_measured integer;
  v_log uuid;
begin
  v_timer := private.lock_timer(p_timer_id);
  perform public.pause_timer(p_timer_id);
  select t.elapsed_seconds into v_seconds from public.work_timers t where t.id = p_timer_id;
  v_measured := greatest(1, round(v_seconds / 60.0)::integer);
  v_log := private.insert_work_log(v_timer.order_id, jsonb_build_object(
    'employee_id', p_payload ->> 'employee_id',
    'activity', v_timer.activity,
    'description', p_payload ->> 'description',
    'minutes', coalesce((p_payload ->> 'minutes')::integer, v_measured),
    'time_reason', p_payload ->> 'time_reason'), 'timer', v_measured);
  update public.work_timers set closed_at = clock_timestamp(), work_log_id = v_log
  where id = p_timer_id;
  perform private.audit_timer_event('work_timers', p_timer_id::text, 'timer_finished');
  return v_log;
end $$;

create or replace function public.discard_timer(p_timer_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_timer(p_timer_id);
  perform public.pause_timer(p_timer_id);
  update public.work_timers set closed_at = clock_timestamp() where id = p_timer_id;
  perform private.audit_timer_event('work_timers', p_timer_id::text, 'timer_discarded');
end $$;

revoke execute on function private.insert_work_log(uuid, jsonb, text, integer) from public, anon, authenticated;
revoke execute on function private.audit_timer_event(text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function private.running_elsewhere(uuid) from public, anon, authenticated;
revoke execute on function private.guard_timer_segment() from public, anon, authenticated;

-- Czas pracy zlecenia: wpisy dziennika (poprawiony liczony raz) i trwające pomiary. -----------

create or replace view public.order_times with (security_invoker = true) as
select o.id as order_id, o.priority, o.received_at,
  t.sla_end, t.closed_at,
  extract(epoch from (coalesce(t.closed_at, now()) - o.received_at))::bigint as calendar_seconds,
  (coalesce(w.seconds, 0) + coalesce(m.seconds, 0))::bigint as work_seconds,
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
left join lateral (
  select sum(k.elapsed_seconds + coalesce(extract(epoch from now() - k.running_since), 0))::bigint
      as seconds
  from public.work_timers k where k.order_id = o.id and k.closed_at is null) m on true
left join public.sla_limits l on l.priority = o.priority;

-- E8: statystyki czasu pracy i SLA, osobno. Tylko odczyt, bez nowych tabel.
-- Funkcje działają z uprawnieniami wywołującego (security invoker), więc obowiązują zasady odczytu
-- zleceń i dziennika: widzi je każdy pracownik (decyzja właściciela), anonim nie. Usunięte zlecenia
-- (E4) nie wchodzą do liczb.

-- Zlecenia przyjęte w okresie [p_from, p_to), według priorytetu. Trzy czasy nie są mieszane:
--   avg_sla_seconds: średni czas SLA zleceń z zakończonym SLA (bez pauz),
--   avg_work_seconds: średni nakład pracy na zlecenie (dziennik plus trwające pomiary),
--   avg_calendar_seconds: średni czas od przyjęcia do zamknięcia zleceń zamkniętych.
-- Przekroczenia tylko tam, gdzie limit jest ustalony (with_limit).
create function public.stats_orders(p_from timestamptz, p_to timestamptz)
returns table (
  priority public.order_priority,
  received bigint,
  sla_finished bigint,
  sla_running bigint,
  avg_sla_seconds bigint,
  with_limit bigint,
  breached bigint,
  avg_work_seconds bigint,
  avg_calendar_seconds bigint
)
language sql stable security invoker set search_path = ''
as $$
  select t.priority,
    count(*),
    count(*) filter (where t.sla_end is not null),
    count(*) filter (where t.sla_end is null),
    (avg(t.sla_seconds) filter (where t.sla_end is not null))::bigint,
    count(*) filter (where t.sla_breached is not null),
    count(*) filter (where t.sla_breached),
    avg(t.work_seconds)::bigint,
    (avg(t.calendar_seconds) filter (where t.closed_at is not null))::bigint
  from public.order_times t
  join public.service_orders o on o.id = t.order_id
  where o.deleted_at is null and t.received_at >= p_from and t.received_at < p_to
  group by t.priority
$$;

-- Praca techników w okresie: wpisy dziennika z okresu (poprawiony wpis liczony raz) i liczba sesji
-- pomiaru rozpoczętych w okresie (bez odrzuconych).
create function public.stats_technicians(p_from timestamptz, p_to timestamptz)
returns table (
  employee_id uuid,
  name text,
  work_seconds bigint,
  work_orders bigint,
  sessions bigint
)
language sql stable security invoker set search_path = ''
as $$
  with logs as (
    select c.employee_id, c.order_id, c.minutes
    from public.work_logs c
    join public.service_orders o on o.id = c.order_id
    where o.deleted_at is null and c.created_at >= p_from and c.created_at < p_to
      and not exists (select 1 from public.work_logs n where n.corrects_id = c.id)
  ), per_log as (
    select employee_id, coalesce(sum(minutes), 0) * 60 as seconds, count(distinct order_id) as orders
    from logs group by employee_id
  ), per_session as (
    select k.employee_id, count(*) as sessions
    from public.work_timers k
    join public.service_orders o on o.id = k.order_id
    where o.deleted_at is null and k.created_at >= p_from and k.created_at < p_to
      and not (k.closed_at is not null and k.work_log_id is null)
    group by k.employee_id
  )
  select e.id, e.name, coalesce(l.seconds, 0)::bigint, coalesce(l.orders, 0)::bigint,
    coalesce(s.sessions, 0)::bigint
  from public.employees e
  left join per_log l on l.employee_id = e.id
  left join per_session s on s.employee_id = e.id
  where l.employee_id is not null or s.employee_id is not null
  order by coalesce(l.seconds, 0) desc, e.name
$$;

revoke execute on function public.stats_orders(timestamptz, timestamptz),
  public.stats_technicians(timestamptz, timestamptz) from public, anon;
grant execute on function public.stats_orders(timestamptz, timestamptz),
  public.stats_technicians(timestamptz, timestamptz) to authenticated;

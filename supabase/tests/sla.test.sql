begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@sla.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'prac@sla.pgtap.test', '{"role":"employee"}');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}');

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create function pg_temp.go(p_order uuid, p_from public.order_status, p_to public.order_status)
returns void language sql as $$ select public.change_order_status(p_order, p_from, p_to, 'powód') $$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as b;
grant select on o to authenticated;

select is((select count(*)::int from order_sla_pauses where order_id in (select a from o union select b from o)), 0, 'nowe zlecenie nie ma pauz');
select pg_temp.go((select a from o), 'received', 'waiting_diagnostics');
select pg_temp.go((select a from o), 'waiting_diagnostics', 'diagnostics');
select pg_temp.go((select a from o), 'diagnostics', 'waiting_customer');
select is((select pause_reason::text || ':' || (resumed_at is null)::text from order_sla_pauses
  where order_id = (select a from o)), 'waiting_customer:true', 'oczekiwanie na klienta otwiera pauzę');
select throws_ok($$insert into order_sla_pauses (order_id, pause_reason, paused_at, created_by)
  values ((select a from o), 'waiting_parts', now(), '00000000-0000-0000-0000-0000000000a1')$$,
  '23505', null, 'druga otwarta pauza jest niemożliwa');

select pg_temp.go((select a from o), 'waiting_customer', 'in_progress');
select is((select count(*)::int from order_sla_pauses where order_id = (select a from o)
  and resumed_at is not null and resumed_by = '00000000-0000-0000-0000-0000000000a1'), 1,
  'powrót do pracy zamyka pauzę i zapisuje kto');
select pg_temp.go((select a from o), 'in_progress', 'waiting_parts');
select pg_temp.go((select a from o), 'waiting_parts', 'in_progress');
select is((select array_agg(pause_reason::text order by id) from order_sla_pauses
  where order_id = (select a from o) and resumed_at is not null),
  array['waiting_customer', 'waiting_parts'], 'wiele okresów, osobno dla klienta i części');
select is((select count(*)::int from order_sla_pauses where order_id = (select a from o)
  and resumed_at is null), 0, 'w pracy nie ma otwartej pauzy');
select pg_temp.go((select a from o), 'in_progress', 'quality_check');
select record_quality_check((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'fault_verified', true,
  'device_tested', true, 'accessories_complete', true, 'data_policy_respected', true));
select is((select sla_running from order_times where order_id = (select a from o)), false,
  'gotowe do odbioru kończy SLA');
select is((select count(*)::int from order_sla_pauses where order_id = (select a from o)), 2,
  'kontrola jakości i gotowość nie dodają pauz');

-- Anulowanie w trakcie pauzy zamyka ją i kończy SLA.
select pg_temp.go((select b from o), 'received', 'waiting_diagnostics');
select pg_temp.go((select b from o), 'waiting_diagnostics', 'diagnostics');
select pg_temp.go((select b from o), 'diagnostics', 'waiting_parts');
select pg_temp.go((select b from o), 'waiting_parts', 'cancelled');
select is((select count(*)::int from order_sla_pauses where order_id = (select b from o)
  and resumed_at is null), 0, 'anulowanie zamyka pauzę');
select is((select sla_running from order_times where order_id = (select b from o)), false,
  'anulowanie kończy SLA');

-- Historii pauz nie da się zmienić ani usunąć.
select throws_ok($$delete from order_sla_pauses where order_id = (select a from o)$$, 'P0001', null, 'pauzy nie da się usunąć');
select throws_ok($$update order_sla_pauses set paused_at = now() - interval '1 day'
  where order_id = (select a from o)$$, 'P0001', null, 'zamkniętej pauzy nie da się zmienić');
select throws_ok($$truncate order_sla_pauses$$, 'P0001', null, 'tabeli nie da się opróżnić');

-- Czasy z ustalonymi znacznikami (wyzwalacze wyłączone tylko na czas ustawienia danych).
set local session_replication_role = replica;
update service_orders set received_at = now() - interval '100 hours' where id = (select a from o);
update order_status_history set created_at = now() - interval '40 hours'
  where order_id = (select a from o) and to_status = 'ready_for_pickup';
update order_sla_pauses set paused_at = now() - interval '90 hours', resumed_at = now() - interval '80 hours'
  where id = (select min(id) from order_sla_pauses where order_id = (select a from o));
update order_sla_pauses set paused_at = now() - interval '70 hours', resumed_at = now() - interval '64 hours'
  where id = (select max(id) from order_sla_pauses where order_id = (select a from o));
set local session_replication_role = origin;

select is((select paused_seconds from order_times where order_id = (select a from o)),
  16 * 3600::bigint, 'suma pauz');
select is((select sla_seconds from order_times where order_id = (select a from o)),
  44 * 3600::bigint, 'czas SLA bez pauz, do końca SLA');
select is((select calendar_seconds from order_times where order_id = (select a from o)),
  100 * 3600::bigint, 'czas kalendarzowy osobno od SLA');
select is((select work_seconds from order_times where order_id = (select a from o)), 0::bigint,
  'czas pracy osobno, bez dziennika zero');
select is((select sla_breached from order_times where order_id = (select a from o)), null,
  'bez limitu nie ma przekroczenia');

-- Limity
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2', '{"role":"employee"}');
set local role authenticated;
select throws_ok($$select set_sla_limit('normal', 40)$$, '42501', null, 'pracownik nie zmienia limitów');
select is((select count(*)::int from sla_limits where limit_hours is null), 3,
  'pracownik widzi limity, żaden nie ma wartości');
select is((select count(*)::int from order_times where order_id = (select a from o)), 1,
  'pracownik widzi czasy zlecenia');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}');
set local role authenticated;
select throws_ok($$select set_sla_limit('normal', 0)$$, 'SD002', null, 'limit od 1 godziny');
select lives_ok($$select set_sla_limit('normal', 40)$$, 'admin ustawia limit');
select is((select sla_breached from order_times where order_id = (select a from o)), true,
  '44 h przy limicie 40 h to przekroczenie');
select set_sla_limit('normal', 50);
select is((select sla_breached from order_times where order_id = (select a from o)), false,
  '44 h przy limicie 50 h to w normie');
reset role;
select is((select count(*)::int from audit_logs where 'sla_limit_changed' = any (events) and created_at >= now() - interval '1 minute'), 2,
  'zmiany limitów w audycie');
select is((select count(*)::int from audit_logs where 'sla_paused' = any (events)
  and entity_id in (select id::text from order_sla_pauses where order_id in (select a from o union select b from o))), 3,
  'pauzy w audycie');

select * from finish();
rollback;

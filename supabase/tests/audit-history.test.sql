begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A', true),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}', true);

-- Ślad audytu od ostatniego znacznika.
create temp table m (id bigint);
insert into m values (0);
create function pg_temp.mark() returns void language sql as $$
  update m set id = (select coalesce(max(a.id), 0) from public.audit_logs a)
$$;
create function pg_temp.trail() returns text language sql as $$
  select string_agg(distinct a.entity_type || ':' || a.action, ' ' order by a.entity_type || ':' || a.action)
  from public.audit_logs a
  where a.id > (select id from m) and a.actor_id = '00000000-0000-0000-0000-0000000000a1'
$$;

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1',
    'technician', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'desktop', 'data_policy', 'preserve'),
    'services', jsonb_build_array(jsonb_build_object('code', 'pc_build', 'description', 'a')),
    'parts', jsonb_build_array(jsonb_build_object('name', 'RAM', 'category', 'ram', 'quantity', 1,
      'supplied_by', 'client'))))
$$;

select pg_temp.mark();
create temp table o as select pg_temp.make() as a;
grant select on o to authenticated;
select is(pg_temp.trail(),
  'customers:insert devices:insert documents:insert order_assignments:insert order_parts:insert order_services:insert order_status_history:insert service_orders:insert',
  'audyt: przyjęcie');

select pg_temp.mark();
select assign_technician((select a from o), '00000000-0000-0000-0000-0000000000e2');
select is(pg_temp.trail(), 'order_assignments:insert order_assignments:update service_orders:update', 'audyt: zmiana technika');

select pg_temp.mark();
select change_order_status((select a from o), 'received', 'waiting_diagnostics', null);
select is(pg_temp.trail(), 'order_status_history:insert service_orders:update', 'audyt: zmiana statusu');

select pg_temp.mark();
select record_diagnostic((select a from o), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","result":"repairable","symptoms":"","tests_performed":"","findings":"","recommendations":""}');
select is(pg_temp.trail(), 'diagnostics:insert', 'audyt: diagnostyka');

select pg_temp.mark();
select record_work_log((select a from o), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","activity":"repair","description":"x"}');
select is(pg_temp.trail(), 'work_logs:insert', 'audyt: wpis dziennika');

select pg_temp.mark();
create temp table t as select start_timer((select a from o), 'testing', '00000000-0000-0000-0000-0000000000e1') as id;
grant select on t to authenticated;
select is(pg_temp.trail(), 'work_timers:insert work_timers:update', 'audyt: start stopera (wiersz i zdarzenie)');
select pg_temp.mark();
select pause_timer((select id from t));
select is(pg_temp.trail(), 'work_timers:update', 'audyt: pauza');
select pg_temp.mark();
select finish_timer((select id from t), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","description":"ok"}');
select is(pg_temp.trail(), 'work_logs:insert work_timers:update', 'audyt: zakończenie kroku');
create temp table t2 as select start_timer((select a from o), 'other', '00000000-0000-0000-0000-0000000000e1') as id;
grant select on t2 to authenticated;
select pg_temp.mark();
select discard_timer((select id from t2));
select is(pg_temp.trail(), 'work_timers:update', 'audyt: odrzucenie pomiaru');

select change_order_status((select a from o), 'waiting_diagnostics', 'diagnostics', null);
select change_order_status((select a from o), 'diagnostics', 'in_progress', null);
select change_order_status((select a from o), 'in_progress', 'quality_check', null);
select pg_temp.mark();
select record_quality_check((select a from o), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","fault_verified":true,"device_tested":true,"accessories_complete":true,"data_policy_respected":true}');
select is(pg_temp.trail(), 'order_status_history:insert quality_checks:insert service_orders:update', 'audyt: kontrola jakości');

select pg_temp.mark();
select release_order((select a from o), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","recipient_name":"Jan"}');
select is(pg_temp.trail(), 'documents:insert order_releases:insert order_status_history:insert service_orders:update', 'audyt: wydanie');

select pg_temp.mark();
select issue_document((select a from o), 'intake');
select is(pg_temp.trail(), 'documents:insert', 'audyt: nowa wersja dokumentu');

select pg_temp.mark();
update customers set last_name = 'Nowak' where id = (select customer_id from service_orders where id = (select a from o));
update employees set name = 'pgTAP C' where id = '00000000-0000-0000-0000-0000000000e2';
update service_catalog set is_active = is_active where code = 'repair';
select is(pg_temp.trail(), 'customers:update employees:update service_catalog:update', 'audyt: kartoteki');

-- Historii nie da się wyczyścić, także właścicielowi bazy.
select throws_ok(format('truncate public.%I cascade', t), 'P0001', null, 'bez czyszczenia: ' || t)
from unnest(array['order_assignments','order_status_history','audit_logs','diagnostics','work_logs',
  'documents','quality_checks','order_releases','work_timers']) as t;
select throws_ok($$delete from order_assignments$$, 'P0001', null, 'przypisań nie można usuwać');

-- D27 (zlecenie a jest już zakończone)
select throws_ok($$select assign_technician((select a from o), '00000000-0000-0000-0000-0000000000e1')$$, 'SD002', null, 'D27: zakończone');
select throws_ok($$select assign_technician((select a from o), null)$$, 'SD002', null, 'D27: nie można też zdjąć');
create temp table c as select pg_temp.make() as a;
grant select on c to authenticated;
select change_order_status((select a from c), 'received', 'cancelled', 'x');
select throws_ok($$select assign_technician((select a from c), null)$$, 'SD002', null, 'D27: anulowane');

-- Spójność
create temp table k as select pg_temp.make() as a;
create function pg_temp.problems() returns text language sql as $$
  select coalesce(string_agg(p.problem, '; ' order by p.problem), 'brak') from private.consistency_problems p
  where p.order_id in (select a from o union select a from c union select a from k)
$$;
select is(pg_temp.problems(), 'brak', 'zwykłe operacje są spójne');
update service_orders set status = 'completed', assigned_technician = null where id = (select a from k);
select is(pg_temp.problems(),
  'status inny niż ostatni wpis historii; technik inny niż aktywne przypisanie; zakończone bez wydania',
  'rozjazdy są wykrywane');
select ok(not has_table_privilege('authenticated', 'private.consistency_problems', 'select')
  and not has_table_privilege('anon', 'private.consistency_problems', 'select'),
  'kontrola spójności nie jest dostępna z aplikacji');

select * from finish();
rollback;

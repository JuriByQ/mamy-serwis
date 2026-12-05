begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A', true),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B', false);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}', true);

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as b;
grant select on o to authenticated;
update service_orders set status = 'diagnostics' where id = (select a from o);

create function pg_temp.report(p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e1', 'result', 'no_fault_found') || p_extra
$$;

select lives_ok($$select record_diagnostic((select a from o), pg_temp.report())$$, 'D21: wystarczą technik i wynik');
select results_eq(
  $$select symptoms, tests_performed, findings, recommendations, actor_id::text from diagnostics where order_id = (select a from o)$$,
  $$values ('', '', '', '', '00000000-0000-0000-0000-0000000000a1')$$, 'puste opisy i autor');
select is((select status::text from service_orders where id = (select a from o)), 'diagnostics', 'raport nie zmienia statusu');
select throws_ok($$select record_diagnostic((select a from o), pg_temp.report() - 'result')$$, 'SD002', null, 'wynik wymagany');
select throws_ok($$select record_diagnostic((select a from o), pg_temp.report() - 'employee_id')$$, 'SD002', null, 'technik wymagany');
select throws_ok($$select record_diagnostic((select a from o), pg_temp.report('{"employee_id":"00000000-0000-0000-0000-0000000000e2"}'))$$,
  'P0001', null, 'D3: nieaktywny technik');

create temp table first as select id from diagnostics where order_id = (select a from o);
grant select on first to authenticated;
select lives_ok($$select record_diagnostic((select a from o), pg_temp.report(jsonb_build_object(
  'result', 'repairable', 'findings', '  zimny lut  ', 'corrects_id', (select id from first))))$$, 'korekta ostatniego raportu');
select results_eq(
  $$select result::text, findings, corrects_id is not null from diagnostics where order_id = (select a from o) order by created_at$$,
  $$values ('no_fault_found', '', false), ('repairable', 'zimny lut', true)$$, 'T19, T20: oba raporty zostają');
select throws_ok($$select record_diagnostic((select a from o), pg_temp.report(jsonb_build_object('corrects_id', (select id from first))))$$,
  'SD002', null, 'nie poprawia się starszego raportu');
select throws_ok($$select record_diagnostic((select b from o), pg_temp.report(jsonb_build_object('corrects_id', (select id from first))))$$,
  'SD002', null, 'nie poprawia się raportu z innego zlecenia');
select throws_ok($$select change_order_status((select a from o), 'diagnostics', 'quality_check', null)$$,
  'SD004', null, 'liczy się nowszy raport z usterką');
select record_diagnostic((select a from o), pg_temp.report());
select lives_ok($$select change_order_status((select a from o), 'diagnostics', 'quality_check', null)$$,
  'po raporcie bez usterki można do kontroli jakości');

update service_orders set status = 'ready_for_pickup' where id = (select a from o);
select lives_ok($$select record_diagnostic((select a from o), pg_temp.report())$$, 'D22: otwarte także przed odbiorem');
update service_orders set status = 'cancelled' where id = (select a from o);
select throws_ok($$select record_diagnostic((select a from o), pg_temp.report())$$, 'SD002', null, 'D22: nie po zamknięciu');

select ok(not has_function_privilege('anon', 'public.record_diagnostic(uuid,jsonb)', 'EXECUTE'), 'anon bez funkcji');
set local role authenticated;
select throws_ok($$insert into diagnostics (order_id, employee_id, symptoms, tests_performed, findings, recommendations, result)
  values ((select b from o), '00000000-0000-0000-0000-0000000000e1', '', '', '', '', 'repairable')$$,
  '42501', null, 'bez bezpośredniego zapisu');
select is((select count(*)::int from diagnostics where order_id = (select a from o)), 4, 'administrator czyta');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","user_metadata":{"role":"admin"}}';
select throws_ok($$select record_diagnostic((select b from o), pg_temp.report())$$, '42501', null, 'bez roli brak zapisu');

select * from finish();
rollback;

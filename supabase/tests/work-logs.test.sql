begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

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

create function pg_temp.entry(p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e1',
    'activity', 'repair', 'description', '  wymiana pasty  ') || p_extra
$$;

select lives_ok($$select record_work_log((select a from o), pg_temp.entry())$$, 'T21: wpis bez czasu');
select results_eq(
  $$select description, minutes, actor_id::text, created_at is not null from work_logs where order_id = (select a from o)$$,
  $$values ('wymiana pasty', null::int, '00000000-0000-0000-0000-0000000000a1', true)$$, 'T21: autor i data');
select throws_ok($$select record_work_log((select a from o), pg_temp.entry('{"description":"  "}'))$$, 'SD002', null, 'notatka wymagana');
select throws_ok($$select record_work_log((select a from o), pg_temp.entry() - 'activity')$$, 'SD002', null, 'rodzaj wymagany');
select throws_ok($$select record_work_log((select a from o), pg_temp.entry('{"minutes":0}'))$$, 'SD002', null, 'czas dodatni');
select throws_ok($$select record_work_log((select a from o), pg_temp.entry('{"employee_id":"00000000-0000-0000-0000-0000000000e2"}'))$$,
  'P0001', null, 'D3: nieaktywny pracownik');

create temp table first as select id from work_logs where order_id = (select a from o);
grant select on first to authenticated;
select record_work_log((select a from o), pg_temp.entry('{"activity":"testing","description":"obciążenie","minutes":120,"time_reason":"pomiar na papierze"}'));
select lives_ok($$select record_work_log((select a from o), pg_temp.entry(jsonb_build_object(
  'description', 'nowa pasta', 'minutes', 45, 'time_reason', 'poprawka', 'corrects_id', (select id from first))))$$, 'T22: korekta starszego wpisu');
select is((select count(*)::int from work_logs where order_id = (select a from o)), 3, 'T22: oryginał zostaje');
select throws_ok($$select record_work_log((select a from o), pg_temp.entry(jsonb_build_object('corrects_id', (select id from first))))$$,
  'SD002', null, 'poprawionego wpisu nie poprawia się drugi raz');
select throws_ok($$select record_work_log((select b from o), pg_temp.entry(jsonb_build_object('corrects_id', (select id from first))))$$,
  'SD002', null, 'korekta tylko w tym samym zleceniu');

select record_diagnostic((select a from o), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","result":"repairable","findings":"sucha pasta","recommendations":"czyścić","symptoms":"tajne"}');
update service_orders set status = 'ready_for_pickup' where id = (select a from o);
create temp table ids as select
  (select id from work_logs where order_id = (select a from o) and description = 'nowa pasta') as fixed,
  (select id from work_logs where order_id = (select a from o) and activity = 'testing') as test,
  (select id from diagnostics where order_id = (select a from o)) as report;
grant select on ids to authenticated;

create function pg_temp.release(p_print jsonb) returns jsonb language sql as $$
  select jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Ola', 'print', p_print)
$$;
create function pg_temp.steps(variadic p_ids uuid[]) returns jsonb language sql as $$
  select jsonb_build_object('steps', (select jsonb_agg(jsonb_build_object('id', i, 'note', false, 'time', false)) from unnest(p_ids) i))
$$;
select throws_ok($$select release_order((select a from o), pg_temp.release(pg_temp.steps((select id from first))))$$,
  'SD002', null, 'nie drukuje się poprawionego wpisu');
select throws_ok($$select release_order((select a from o), pg_temp.release(
  jsonb_build_object('diagnostic', jsonb_build_object('id', gen_random_uuid(), 'findings', true))))$$,
  'SD002', null, 'tylko ostatni raport tego zlecenia');
select is((select status::text from service_orders where id = (select a from o)), 'ready_for_pickup', 'odmowa niczego nie zapisuje');
select lives_ok($$select release_order((select a from o), pg_temp.release(jsonb_build_object(
  'steps', jsonb_build_array(
    jsonb_build_object('id', (select test from ids), 'note', false, 'time', true),
    jsonb_build_object('id', (select fixed from ids), 'note', true, 'time', false)),
  'diagnostic', jsonb_build_object('id', (select report from ids), 'findings', true, 'recommendations', false))))$$, 'wydanie z wyborem');
create function pg_temp.snapshot(p_version int) returns jsonb language sql as $$
  select snapshot from public.documents where order_id = (select a from o) and type = 'release' and version = p_version
$$;
select is(pg_temp.snapshot(1) -> 'work',
  '[{"activity":"repair","description":"nowa pasta"},{"activity":"testing","minutes":120}]'::jsonb,
  'tylko wybrane pola, w kolejności prac');
select is(pg_temp.snapshot(1) -> 'diagnosis', '{"findings":"sucha pasta"}'::jsonb, 'tylko ustalenia');
select ok(strpos(pg_temp.snapshot(1)::text, 'obciążenie') = 0 and strpos(pg_temp.snapshot(1)::text, 'czyścić') = 0,
  'ukrytych treści nie ma w kopii');
select lives_ok($$select issue_document((select a from o), 'release')$$, 'nowa wersja bez wyboru');
select is(pg_temp.snapshot(2) -> 'work', '[]'::jsonb, 'bez wyboru nic z dziennika');
select throws_ok($$select issue_document((select a from o), 'intake', '{"steps":[]}')$$, 'SD002', null, 'przyjęcie bez wyboru');
select throws_ok($$select record_work_log((select a from o), pg_temp.entry())$$, 'SD002', null, 'D23: nie po zamknięciu');

select ok(not has_function_privilege('anon', 'public.record_work_log(uuid,jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.issue_document(uuid,public.document_type,jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.print_selection(uuid,jsonb)', 'EXECUTE'), 'uprawnienia');
set local role authenticated;
select throws_ok($$insert into work_logs (order_id, employee_id, activity, description)
  values ((select b from o), '00000000-0000-0000-0000-0000000000e1', 'other', 'x')$$, '42501', null, 'bez bezpośredniego zapisu');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","user_metadata":{"role":"admin"}}';
select throws_ok($$select record_work_log((select b from o), pg_temp.entry())$$, '42501', null, 'bez roli brak zapisu');

select * from finish();
rollback;

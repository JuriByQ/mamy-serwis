begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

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
create temp table o as select pg_temp.make() as a;
grant select on o to authenticated;

create function pg_temp.start(p_activity public.work_activity default 'diagnostics') returns uuid language sql as $$
  select public.start_timer((select a from o), p_activity, '00000000-0000-0000-0000-0000000000e1')
$$;
create temp table t as select pg_temp.start() as id;
grant select on t to authenticated;
-- Udajemy, że minęło p_seconds od włączenia.
create function pg_temp.pass(p_seconds int) returns void language sql as $$
  update public.work_timers set running_since = running_since - make_interval(secs => p_seconds)
  where id = (select id from t)
$$;

select ok((select running_since is not null and elapsed_seconds = 0 from work_timers where id = (select id from t)), 'play włącza stoper');
select is(pg_temp.start(), (select id from t), 'ponowne play nie tworzy drugiego pomiaru');
select pg_temp.pass(90);
select lives_ok($$select pause_timer((select id from t))$$, 'pauza');
select ok((select running_since is null and elapsed_seconds between 90 and 95 from work_timers where id = (select id from t)), 'pauza sumuje czas');
select pause_timer((select id from t));
select ok((select elapsed_seconds between 90 and 95 from work_timers where id = (select id from t)), 'druga pauza nic nie dodaje');
select pg_temp.start();
select pg_temp.pass(60);
select pause_timer((select id from t));
select ok((select elapsed_seconds between 150 and 156 from work_timers where id = (select id from t)), 'wznowienie dolicza');
select isnt(pg_temp.start('testing'), (select id from t), 'inny krok ma własny stoper');
select pause_timer((select id from work_timers where order_id = (select a from o) and activity = 'testing' and closed_at is null));
select throws_ok($$select start_timer((select a from o), 'repair', '00000000-0000-0000-0000-0000000000e2')$$, 'P0001', null, 'D3: nieaktywny technik');

update service_orders set status = 'diagnostics' where id = (select a from o);
select throws_ok($$select change_order_status((select a from o), 'diagnostics', 'cancelled', 'x')$$, 'SD005', null, 'nie zamyka się zlecenia z pomiarem');
select throws_ok($$select finish_timer((select id from t), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","description":" "}')$$,
  'SD002', null, 'notatka wymagana');
select pg_temp.start();
select pg_temp.pass(30);
create temp table log as select finish_timer((select id from t),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e1","description":"sprawdzone"}') as id;
grant select on log to authenticated;
select results_eq($$select activity::text, description, minutes from work_logs where id = (select id from log)$$,
  $$values ('diagnostics', 'sprawdzone', 3)$$, 'zakończenie zapisuje zmierzony czas (186 s to 3 min)');
select ok((select running_since is null and closed_at is not null and elapsed_seconds between 180 and 190
  and work_log_id = (select id from log) from work_timers where id = (select id from t)), 'pomiar zamknięty, zmierzone sekundy zostają');
select throws_ok($$select finish_timer((select id from t), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","description":"x"}')$$,
  'SD002', null, 'nie kończy się dwa razy');
select throws_ok($$update work_timers set elapsed_seconds = 1 where id = (select id from t)$$, 'P0001', null, 'zamknięty pomiar jest niezmienny');
select throws_ok($$delete from work_timers where id = (select id from t)$$, 'P0001', null, 'pomiarów się nie usuwa');
select isnt(pg_temp.start(), (select id from t), 'po zakończeniu play zaczyna od nowa');

create temp table other as select id from work_timers where order_id = (select a from o) and closed_at is null and activity = 'diagnostics';
grant select on other to authenticated;
select throws_ok($$select pg_temp.start('testing')$$, 'SD007', null, 'D30: drugi pomiar tego technika naraz jest odrzucony');
select pause_timer((select id from other));
create temp table second as select pg_temp.start('testing') as id;
grant select on second to authenticated;
select is((select count(*)::int from work_timers where order_id = (select a from o) and running_since is not null), 1, 'trwa jeden pomiar naraz');
select throws_ok($$select finish_timer((select id from second),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e1","description":"noc","minutes":15}')$$,
  'SD002', null, 'zmiana zmierzonego czasu wymaga uzasadnienia');
select lives_ok($$select finish_timer((select id from second),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e1","description":"noc","minutes":15,"time_reason":"zapomniana pauza"}')$$, 'czas można poprawić z uzasadnieniem');
select is((select minutes from work_logs where order_id = (select a from o) and description = 'noc'), 15, 'zapisany poprawiony czas');
select discard_timer((select id from other));
select lives_ok($$select change_order_status((select a from o), 'diagnostics', 'cancelled', 'x')$$, 'po zakończeniu i odrzuceniu można zamknąć');
select throws_ok($$select pg_temp.start()$$, 'SD002', null, 'w zamkniętym zleceniu nie ma stopera');

select ok(not has_function_privilege('anon', 'public.start_timer(uuid,public.work_activity,uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.pause_timer(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.finish_timer(uuid,jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.discard_timer(uuid)', 'EXECUTE')
  and not has_table_privilege('authenticated', 'public.work_timers', 'INSERT,UPDATE,DELETE'), 'uprawnienia');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","user_metadata":{"role":"admin"}}';
select throws_ok($$select pause_timer((select id from t))$$, '42501', null, 'bez roli brak dostępu');

select * from finish();
rollback;

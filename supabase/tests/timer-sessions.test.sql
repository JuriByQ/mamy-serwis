begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'admin@ses.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'prac@ses.pgtap.test', '{"role":"employee"}');
insert into employees (id, name, user_id) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A', null),
  ('00000000-0000-0000-0000-0000000000e3', 'pgTAP C', '00000000-0000-0000-0000-0000000000b2');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1', '{"role":"admin"}');

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create function pg_temp.msg(p text) returns text language plpgsql as $$
begin execute p; return null; exception when others then return sqlstate || ': ' || sqlerrm; end $$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as b;
grant select on o to authenticated;
create function pg_temp.number(p uuid) returns text language sql as $$
  select order_number from service_orders where id = p $$;

-- START: sesja z trwającym segmentem
create temp table t1 as select start_timer((select a from o), 'repair',
  '00000000-0000-0000-0000-0000000000e1') as id;
select is((select count(*)::int from work_timer_segments where timer_id = (select id from t1)
  and ended_at is null), 1, 'start otwiera segment');
select is(start_timer((select a from o), 'repair', '00000000-0000-0000-0000-0000000000e1'),
  (select id from t1), 'ponowny start jest idempotentny');
select is((select count(*)::int from work_timer_segments where timer_id = (select id from t1)), 1,
  'ponowny start nie dodaje segmentu');
select is((select count(*)::int from audit_logs where entity_id = (select id::text from t1)
  and 'timer_started' = any (events)), 1, 'start w audycie');

-- D30: jeden trwający pomiar na technika we wszystkich zleceniach
select is(pg_temp.msg($$select start_timer((select b from o), 'repair', '00000000-0000-0000-0000-0000000000e1')$$),
  'SD007: Technik ma trwający pomiar w zleceniu ' || pg_temp.number((select a from o)) || '.',
  'start w innym zleceniu wskazuje zlecenie z trwającym pomiarem');
select throws_ok($$insert into work_timer_segments (timer_id, employee_id, started_at)
  values ((select id from t1), '00000000-0000-0000-0000-0000000000e1', now())$$,
  '23505', null, 'baza nie dopuści drugiego trwającego segmentu');
select throws_ok($$insert into work_timer_segments (timer_id, employee_id, started_at)
  values ((select id from t1), '00000000-0000-0000-0000-0000000000e3', now())$$,
  '23505', null, 'ani drugiego trwającego segmentu tej samej sesji');

-- Różni technicy mierzą to samo zlecenie równolegle
create temp table t3 as select start_timer((select a from o), 'repair',
  '00000000-0000-0000-0000-0000000000e3') as id;
select isnt((select id from t3), (select id from t1), 'drugi technik ma własną sesję tej samej czynności');
select is((select count(*)::int from work_timer_segments s join work_timers t on t.id = s.timer_id
  where t.order_id = (select a from o) and s.ended_at is null), 2, 'dwóch techników mierzy naraz');

-- PAUZA i WZNÓW
create function pg_temp.age(p_timer uuid, p_seconds int) returns void language sql as $$
  update work_timer_segments set started_at = started_at - make_interval(secs => p_seconds)
  where timer_id = p_timer and ended_at is null;
  update work_timers set running_since = running_since - make_interval(secs => p_seconds)
  where id = p_timer
$$;
set local session_replication_role = replica;
select pg_temp.age((select id from t1), 600);
set local session_replication_role = origin;
select pause_timer((select id from t1));
select is((select count(*)::int from work_timer_segments where timer_id = (select id from t1)
  and ended_at is not null), 1, 'pauza zamyka segment');
select is((select elapsed_seconds from work_timers where id = (select id from t1)) between 600 and 605,
  true, 'pauza dolicza czas segmentu');
select is((select elapsed_seconds from work_timers where id = (select id from t1)),
  (select sum(round(extract(epoch from ended_at - started_at)))::int from work_timer_segments
   where timer_id = (select id from t1)), 'jeden rejestr: suma segmentów to czas sesji');
select is((select count(*)::int from audit_logs where entity_id = (select id::text from t1)
  and 'timer_paused' = any (events)), 1, 'pauza w audycie');
select lives_ok($$select pause_timer((select id from t1))$$, 'ponowna pauza jest idempotentna');
select is((select count(*)::int from audit_logs where entity_id = (select id::text from t1)
  and 'timer_paused' = any (events)), 1, 'ponowna pauza nie dubluje zdarzenia');

select is((select count(*)::int from work_timer_segments where timer_id = (select id from t1)), 1,
  'przed wznowieniem jeden odcinek');
select start_timer((select a from o), 'repair', '00000000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from work_timer_segments where timer_id = (select id from t1)), 2,
  'wznowienie dodaje odcinek tej samej sesji');
select is((select count(*)::int from audit_logs where entity_id = (select id::text from t1)
  and 'timer_resumed' = any (events)), 1, 'wznowienie w audycie');

-- Historii odcinków nie da się zmienić
select throws_ok($$update work_timer_segments set started_at = now() where timer_id = (select id from t1)$$,
  'P0001', null, 'odcinka nie da się przesunąć');
select throws_ok($$delete from work_timer_segments where timer_id = (select id from t1)$$,
  'P0001', null, 'odcinka nie da się usunąć');

-- Po pauzie technik może zacząć w innym zleceniu
select pause_timer((select id from t1));
select lives_ok($$select start_timer((select b from o), 'repair', '00000000-0000-0000-0000-0000000000e1')$$,
  'po pauzie start w innym zleceniu');

-- Czas ręczny i korekty (D31)
select is(substr(pg_temp.msg($$select record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'activity', 'repair', 'description', 'x',
  'minutes', 30))$$), 1, 5), 'SD002', 'czas ręczny wymaga uzasadnienia');
create temp table m as select record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'activity', 'repair', 'description', 'x',
  'minutes', 30, 'time_reason', 'praca poza stanowiskiem')) as id;
grant select on m to authenticated;
select is((select time_source || ':' || time_reason from work_logs where id = (select id from m)),
  'manual:praca poza stanowiskiem', 'ręczny czas zapisuje źródło i uzasadnienie');
select is((select count(*)::int from work_logs where order_id = (select a from o)
  and minutes is null and time_reason is null), 0, 'tło: brak wpisów bez czasu');
select lives_ok($$select record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'activity', 'repair', 'description', 'bez czasu'))$$,
  'wpis bez czasu nie wymaga uzasadnienia');
select is(substr(pg_temp.msg($$select record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'activity', 'repair', 'description', 'x',
  'minutes', 45, 'corrects_id', (select id from m)))$$), 1, 5), 'SD002', 'zmiana czasu w korekcie wymaga uzasadnienia');
select lives_ok($$select record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'activity', 'repair', 'description', 'x',
  'minutes', 45, 'time_reason', 'pomyłka w minutach', 'corrects_id', (select id from m)))$$,
  'korekta czasu z uzasadnieniem');
select is((select count(*)::int from audit_logs where 'time_corrected' = any (events)
  and details = '{"from_minutes": 30, "to_minutes": 45}'
  and entity_id in (select id::text from work_logs where order_id = (select a from o))), 1,
  'korekta czasu w audycie (z i na)');

-- Zakończenie: zmierzony czas bez uzasadnienia, zmieniony z nim
set local session_replication_role = replica;
select pg_temp.age((select id from t3), 1200);
set local session_replication_role = origin;
select pause_timer((select id from t3));
select is(substr(pg_temp.msg($$select finish_timer((select id from t3), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e3', 'description', 'x', 'minutes', 5))$$), 1, 5),
  'SD002', 'zmiana zmierzonego czasu wymaga uzasadnienia');
select lives_ok($$select finish_timer((select id from t3), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e3', 'description', 'x'))$$,
  'zakończenie bez zmiany czasu nie wymaga uzasadnienia');
select is((select time_source || ':' || minutes from work_logs
  where employee_id = '00000000-0000-0000-0000-0000000000e3' and order_id = (select a from o)),
  'timer:20', 'czas ze stopera ma źródło timer');

-- Czas pracy zlecenia: wpisy dziennika (poprawiony raz) i trwające pomiary
select is((select work_seconds from order_times where order_id = (select a from o)) between (45 + 20) * 60 + 600 and (45 + 20) * 60 + 610,
  true, 'czas pracy: wpisy (poprawiony raz) i otwarte pomiary');

select * from finish();
rollback;

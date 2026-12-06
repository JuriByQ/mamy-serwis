begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'admin@stat.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'prac@stat.pgtap.test', '{"role":"employee"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'brak@stat.pgtap.test', '{}');
insert into employees (id, name, user_id) values
  ('00000000-0000-0000-0000-0000000000f1', 'pgTAP Stat A', null),
  ('00000000-0000-0000-0000-0000000000f3', 'pgTAP Stat C', '00000000-0000-0000-0000-0000000000c2');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', '{"role":"admin"}');

create function pg_temp.make(p_priority text) returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'), 'priority', p_priority,
    'received_by', '00000000-0000-0000-0000-0000000000f1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make('normal') as a, pg_temp.make('urgent') as b,
  pg_temp.make('normal') as c;
grant select on o to authenticated;

select set_sla_limit('normal', 1);
select set_sla_limit('urgent', null);

-- Praca: wpis 30 minut z poprawką do 45 (liczy się raz) oraz wpis drugiego technika.
create temp table m as select record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000f1', 'activity', 'repair', 'description', 'x',
  'minutes', 30, 'time_reason', 'poza stanowiskiem')) as id;
select record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000f1', 'activity', 'repair', 'description', 'x',
  'minutes', 45, 'time_reason', 'pomyłka', 'corrects_id', (select id from m)));
select record_work_log((select b from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000f3', 'activity', 'repair', 'description', 'y',
  'minutes', 15, 'time_reason', 'poza stanowiskiem'));
-- Sesje: jedna zachowana, jedna odrzucona.
create temp table t1 as select start_timer((select a from o), 'testing',
  '00000000-0000-0000-0000-0000000000f1') as id;
select pause_timer((select id from t1));
create temp table t2 as select start_timer((select b from o), 'testing',
  '00000000-0000-0000-0000-0000000000f3') as id;
select pause_timer((select id from t2));
select discard_timer((select id from t2));

-- Okres testowy z odległej przeszłości, żeby nie mieszać danych deweloperskich.
set local session_replication_role = replica;
update service_orders set received_at = '2020-01-01 10:00+00'
  where id in (select a from o union select b from o union select c from o);
update order_status_history set created_at = '2020-01-01 10:00+00'
  where order_id in (select a from o union select b from o union select c from o);
update work_logs set created_at = '2020-01-01 11:00+00'
  where order_id in (select a from o union select b from o union select c from o);
update work_timers set created_at = '2020-01-01 12:00+00'
  where order_id in (select a from o union select b from o union select c from o);
set local session_replication_role = origin;

create temp table so as select * from public.stats_orders('2020-01-01 00:00+00', '2020-01-02 00:00+00');

-- Zlecenia według priorytetu
select is((select received from so where priority::text = 'normal'), 2::bigint, 'dwa zlecenia normalne w okresie');
select is((select received from so where priority::text = 'urgent'), 1::bigint, 'jedno pilne w okresie');
select is((select sla_running from so where priority::text = 'normal'), 2::bigint, 'SLA trwa w obu normalnych');
select is((select sla_finished from so where priority::text = 'normal'), 0::bigint, 'żadne SLA nie jest zakończone');
select is((select avg_sla_seconds from so where priority::text = 'normal'), null, 'bez zakończonych SLA nie ma średniej');
select is((select avg_calendar_seconds from so where priority::text = 'normal'), null, 'bez zamkniętych nie ma średniego czasu kalendarzowego');
select is((select (with_limit, breached) from so where priority::text = 'normal'), (2::bigint, 2::bigint),
  'przy limicie godzinowym oba zlecenia z 2020 roku przekraczają SLA');
select is((select (with_limit, breached) from so where priority::text = 'urgent'), (0::bigint, 0::bigint),
  'bez limitu nie ma przekroczeń');
select is((select avg_work_seconds from so where priority::text = 'normal') between 1350 and 1352, true,
  'średni nakład: poprawiony wpis (45 min) liczony raz, drugie zlecenie bez pracy');
select is((select avg_work_seconds from so where priority::text = 'urgent'), 900::bigint, 'nakład zlecenia pilnego, odrzucony pomiar nie liczy się');

-- Technicy
select is((select work_seconds from public.stats_technicians('2020-01-01 00:00+00', '2020-01-02 00:00+00')
  where name = 'pgTAP Stat A'), 2700::bigint, 'czas technika A: korekta liczona raz');
select is((select (work_orders, sessions) from public.stats_technicians('2020-01-01 00:00+00', '2020-01-02 00:00+00')
  where name = 'pgTAP Stat A'), (1::bigint, 1::bigint), 'technik A: jedno zlecenie i jedna sesja');
select is((select (work_seconds, sessions) from public.stats_technicians('2020-01-01 00:00+00', '2020-01-02 00:00+00')
  where name = 'pgTAP Stat C'), (900::bigint, 0::bigint), 'technik C: odrzucona sesja nie jest sesją');
select is((select array_agg(name order by work_seconds desc) from public.stats_technicians('2020-01-01 00:00+00', '2020-01-02 00:00+00')),
  array['pgTAP Stat A', 'pgTAP Stat C'], 'technicy od największego czasu');
select is((select count(*)::int from public.stats_orders('1999-01-01 00:00+00', '1999-02-01 00:00+00')), 0,
  'okres bez zleceń daje pusty wynik');

-- Usunięte zlecenie wypada z liczb
select delete_order((select b from o), 'pomyłka');
select is((select count(*)::int from public.stats_orders('2020-01-01 00:00+00', '2020-01-02 00:00+00')
  where priority = 'urgent'), 0, 'usunięte zlecenie nie wchodzi do statystyk zleceń');
select is((select count(*)::int from public.stats_technicians('2020-01-01 00:00+00', '2020-01-02 00:00+00')
  where name = 'pgTAP Stat C'), 0, 'ani do statystyk techników');

-- Uprawnienia: pracownik widzi, anonim nie, konto bez roli nie widzi danych
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', '{"role":"employee"}');
set local role authenticated;
select is((select received from public.stats_orders('2020-01-01 00:00+00', '2020-01-02 00:00+00')
  where priority = 'normal'), 2::bigint, 'pracownik widzi statystyki');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', '{}');
set local role authenticated;
select is((select count(*)::int from public.stats_orders('2020-01-01 00:00+00', '2020-01-02 00:00+00')), 0,
  'konto bez roli nie widzi zleceń w statystykach');
reset role;
set local role anon;
select throws_ok($$select * from public.stats_orders('2020-01-01 00:00+00', '2020-01-02 00:00+00')$$,
  '42501', null, 'anonim nie wywołuje statystyk');
reset role;

select * from finish();
rollback;

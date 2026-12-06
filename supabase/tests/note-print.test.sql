begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@print.pgtap.test', '{"role":"admin"}');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}', true);

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as other, pg_temp.make() as cancelled;
create function pg_temp.pt(p_order uuid, p_activity public.work_activity, p_body text) returns uuid
language sql as $$ select public.add_note_point(p_order, p_activity, p_body, gen_random_uuid()) $$;
create temp table pts as select
  pg_temp.pt((select a from o), 'repair', 'sekret-naprawa-1') as r1,
  pg_temp.pt((select a from o), 'repair', 'sekret-naprawa-2') as r2,
  pg_temp.pt((select a from o), 'testing', 'sekret-testy') as t1,
  pg_temp.pt((select a from o), 'repair', 'sekret-wycofana') as gone,
  pg_temp.pt((select other from o), 'repair', 'sekret-cudza') as foreign_one,
  pg_temp.pt((select cancelled from o), 'repair', 'sekret-zwrot') as c1;
select public.withdraw_note_point((select gone from pts));
update service_orders set status = 'ready_for_pickup' where id = (select a from o);
select change_order_status((select cancelled from o), 'received', 'cancelled', 'rezygnacja');

create function pg_temp.release(p_order uuid, p_notes jsonb) returns uuid language sql as $$
  select public.release_order(p_order, jsonb_build_object(
    'employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan',
    'print', jsonb_build_object('notes', p_notes)))
$$;
create function pg_temp.sel(variadic p_ids uuid[]) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('activity', 'repair', 'points', to_jsonb(p_ids))) $$;

-- odmowy nie zostawiają dokumentu ani wydania
select throws_ok($$select pg_temp.release((select a from o), pg_temp.sel((select r1 from pts)))$$,
  'SD002', null, 'zbiór nieaktualny: brakuje jednego punktu notatki');
select throws_ok($$select pg_temp.release((select a from o), pg_temp.sel((select r1 from pts), (select r2 from pts), (select gone from pts)))$$,
  'SD002', null, 'wycofany punkt nie jest częścią notatki');
select throws_ok($$select pg_temp.release((select a from o), pg_temp.sel((select foreign_one from pts)))$$,
  'SD002', null, 'cudzy punkt');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_array(
  jsonb_build_object('activity', 'repair', 'points', jsonb_build_array((select r1 from pts), (select r2 from pts))),
  jsonb_build_object('activity', 'repair', 'points', jsonb_build_array((select r1 from pts), (select r2 from pts)))))$$,
  'SD002', null, 'czynność nie może się powtórzyć');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_array(
  jsonb_build_object('activity', 'repair', 'points', jsonb_build_array())))$$,
  'SD002', null, 'wybrana notatka nie może być pusta');
select is((select status::text from service_orders where id = (select a from o)), 'ready_for_pickup', 'odmowa nie zmienia statusu');
select is((select count(*)::int from documents where order_id = (select a from o) and type = 'release'), 0,
  'odmowa nie tworzy dokumentu');

-- wydanie z jedną notatką
select lives_ok($$select pg_temp.release((select a from o), pg_temp.sel((select r1 from pts), (select r2 from pts)))$$,
  'wydanie z wybraną notatką');
create temp table d as select snapshot from documents where order_id = (select a from o) and type = 'release' and version = 1;
select is((select snapshot -> 'notes' from d), '[{"activity":"repair","points":["sekret-naprawa-1","sekret-naprawa-2"]}]'::jsonb,
  'kopia ma treść wybranej notatki w kolejności');
select ok((select snapshot::text not like '%sekret-testy%' and snapshot::text not like '%sekret-wycofana%'
  and snapshot::text not like '%actor%' from d), 'niewybrane, wycofane punkty i autorzy nie trafiają do kopii');

-- późniejsze wycofanie nie zmienia wydanej kopii; nowa wersja bez wyboru nie ma notatek
update order_note_points set withdrawn_at = clock_timestamp(), withdrawn_by = auth.uid() where id = (select r1 from pts);
select is((select md5(snapshot::text) from documents where order_id = (select a from o) and type = 'release' and version = 1),
  (select md5(snapshot::text) from d), 'wydana kopia się nie zmienia');
select public.issue_document((select a from o), 'release', null);
select ok((select snapshot::text not like '%sekret%' and not snapshot ? 'notes' from documents
  where order_id = (select a from o) and type = 'release' and version = 2), 'nowa wersja bez wyboru nie ma notatek');

-- zwrot anulowanego zlecenia
select lives_ok($$select public.release_order((select cancelled from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan',
  'print', jsonb_build_object('notes', jsonb_build_array(jsonb_build_object('activity', 'repair',
    'points', jsonb_build_array((select c1 from pts)))))))$$, 'zwrot anulowanego zlecenia przyjmuje notatki');
select is((select snapshot -> 'notes' -> 0 -> 'points' ->> 0 from documents where order_id = (select cancelled from o) and type = 'release' and version = 1),
  'sekret-zwrot', 'kopia zwrotu ma treść notatki');

select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Dokument klienta: wewnętrzne domyślnie, publiczne tylko po świadomym wyborze.
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@priv.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'prac@priv.pgtap.test', '{"role":"employee"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'bez@priv.pgtap.test', '{}');
insert into employees (id, name, user_id) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B', '00000000-0000-0000-0000-0000000000a2');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}');

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'nie włącza się',
    'device', jsonb_build_object('type', 'laptop', 'data_policy', 'preserve', 'producer', 'Lenovo',
      'notes', 'SEKRET-URZADZENIE', 'visual_condition', 'rysa na pokrywie'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'diagnoza'))))
$$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as other;
grant select on o to authenticated;

-- 15: przyjęcie nie zawiera danych wewnętrznych, 1: devices.notes poza kopią
select is((select count(*)::int from devices where notes = 'SEKRET-URZADZENIE'), 2,
  'uwagi urządzenia są zapisane w zleceniu (wewnętrznie)');
select ok((select snapshot::text not like '%SEKRET-URZADZENIE%' from documents
  where order_id = (select a from o) and type = 'intake'), 'devices.notes nie trafia do kopii przyjęcia');
select ok((select not (snapshot -> 'device') ? 'notes' and snapshot -> 'device' ->> 'visual_condition' = 'rysa na pokrywie'
  from documents where order_id = (select a from o) and type = 'intake'),
  'urządzenie w kopii: bez klucza notes, stan wizualny zostaje');
select ok((select not (snapshot ? 'work') and not (snapshot ? 'diagnosis') and not (snapshot ? 'messages')
  and not (snapshot ? 'notes') and snapshot -> 'release' = 'null'::jsonb from documents
  where order_id = (select a from o) and type = 'intake'), 'przyjęcie nie ma wyboru treści, prac ani wydania');
select ok((select snapshot::text not like '%"id"%' and snapshot::text not like '%order_id%'
  and snapshot::text not like '%actor%' from documents where order_id = (select a from o) and type = 'intake'),
  'kopia przyjęcia bez identyfikatorów i autorów');

-- praca, diagnoza, notatki wewnętrzne
create temp table ids as select
  public.record_diagnostic((select a from o), jsonb_build_object(
    'employee_id', '00000000-0000-0000-0000-0000000000e1', 'result', 'repairable',
    'symptoms', 'SEKRET-OBJAWY', 'tests_performed', 'SEKRET-TESTY',
    'findings', 'Zimny lut', 'recommendations', 'Wymiana pasty', 'internal_notes', 'SEKRET-DIAG')) as report;
select public.record_work_log((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'activity', 'repair',
  'description', 'SEKRET-DZIENNIK'));
create temp table w as select id from work_logs where order_id = (select a from o);
select public.add_note_point((select a from o), 'repair', 'SEKRET-PUNKT', gen_random_uuid());

-- komunikaty: szkic, opublikowany, wycofany
create function pg_temp.msg(p_order uuid, p_body text) returns uuid
language sql as $$ select public.add_customer_message(p_order, p_body, null, gen_random_uuid()) $$;
create temp table m as select
  pg_temp.msg((select a from o), 'SEKRET-SZKIC') as draft,
  pg_temp.msg((select a from o), 'Naprawa zakończona') as pub,
  pg_temp.msg((select a from o), 'Opublikowany, ale niewybrany') as unpicked,
  pg_temp.msg((select a from o), 'SEKRET-WYCOFANY') as gone;
select public.publish_customer_message((select pub from m));
select public.publish_customer_message((select unpicked from m));
select public.publish_customer_message((select gone from m));
select public.withdraw_customer_message((select gone from m));

-- kontrola jakości z uwagami wewnętrznymi
update service_orders set status = 'quality_check' where id = (select a from o);
select public.record_quality_check((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'fault_verified', true,
  'device_tested', true, 'accessories_complete', true, 'data_policy_respected', true,
  'notes', 'SEKRET-KONTROLA'));

create function pg_temp.release(p_order uuid, p_print jsonb default null, p_notes text default 'SEKRET-WYDANIE')
returns uuid language sql as $$
  select public.release_order(p_order, jsonb_build_object(
    'employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan Odbiorca',
    'notes', p_notes) || case when p_print is null then '{}'::jsonb else jsonb_build_object('print', p_print) end)
$$;

-- 11 i 6–8: bezpośrednie wywołanie RPC z cudzymi, wewnętrznymi lub niedozwolonymi identyfikatorami
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_object('messages', jsonb_build_array((select draft from m))))$$,
  'SD002', null, 'szkic komunikatu odrzucony przez RPC');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_object('messages', jsonb_build_array((select gone from m))))$$,
  'SD002', null, 'wycofany komunikat odrzucony przez RPC');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_object('messages', jsonb_build_array(gen_random_uuid())))$$,
  'SD002', null, 'nieistniejący identyfikator komunikatu odrzucony');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_object('steps', jsonb_build_array(
  jsonb_build_object('id', (select report from ids), 'note', true, 'time', false))))$$,
  'SD002', null, 'identyfikator diagnozy nie jest wpisem dziennika (11)');
select is((select count(*)::int from documents where order_id = (select a from o) and type = 'release'), 0,
  'odmowy nie zostawiają dokumentu wydania');

-- 9: bez świadomego wyboru nic z treści wewnętrznej ani opublikowanych komunikatów
select lives_ok($$select pg_temp.release((select a from o))$$, 'wydanie bez wyboru treści');
create temp table d1 as select snapshot, id from documents
  where order_id = (select a from o) and type = 'release' and version = 1;
select ok((select snapshot::text not like '%SEKRET%' from d1),
  'kopia wydania nie ma żadnych treści wewnętrznych (urządzenie, kontrola, wydanie, dziennik, diagnoza, punkty, szkice)');
select ok((select not (snapshot -> 'release') ? 'notes' from d1), 'order_releases.notes poza kopią (3)');
select ok((select not (snapshot -> 'quality_check') ? 'notes' and not (snapshot -> 'quality_check') ? 'employee' from d1),
  'quality_checks.notes i autor kontroli poza kopią (2)');
select ok((select snapshot::text not like '%Naprawa zakończona%' and snapshot::text not like '%niewybrany%' from d1),
  'opublikowany komunikat nie trafia na wydruk bez świadomego wyboru (9)');
select ok((select snapshot -> 'work' = '[]'::jsonb and snapshot -> 'diagnosis' = '{}'::jsonb from d1),
  'dziennik pracy i diagnoza (4, 5): puste bez wyboru');

-- wydanie z wyborem: wersja 2 tego samego dokumentu
select lives_ok($$select public.issue_document((select a from o), 'release', jsonb_build_object(
  'messages', jsonb_build_array((select pub from m)),
  'steps', jsonb_build_array(jsonb_build_object('id', (select id from w), 'note', false, 'time', false)),
  'diagnostic', jsonb_build_object('id', (select report from ids), 'findings', true, 'recommendations', false)))$$,
  'wystawienie z wyborem komunikatu, kroku i ustaleń');
create temp table d2 as select snapshot, id from documents
  where order_id = (select a from o) and type = 'release' and version = 2;
select is((select snapshot -> 'messages' from d2), '["Naprawa zakończona"]'::jsonb,
  'wybrany komunikat w dokładnie zatwierdzonej postaci (10)');
select is((select snapshot -> 'diagnosis' from d2), '{"findings":"Zimny lut"}'::jsonb,
  'z diagnozy tylko zaznaczone ustalenia; objawy, testy i uwagi poza kopią (4)');
select is((select snapshot -> 'work' from d2), '[{"activity":"repair"}]'::jsonb,
  'wpis dziennika bez zaznaczonej treści i czasu: sam krok (5)');
select ok((select snapshot::text not like '%SEKRET%' from d2),
  'także dokument z wyborem nie ma treści wewnętrznych');

-- 13, 14: zmiana danych źródłowych po wydaniu nie zmienia dokumentu
create temp table h as select md5(snapshot::text) as h1 from d1;
update devices set notes = 'SEKRET-PO-WYDANIU', producer = 'Zmieniony' where order_id = (select a from o);
update customers set first_name = 'Zmieniona' where id = (select customer_id from service_orders where id = (select a from o));
select is((select md5(snapshot::text) from documents where id = (select id from d1)), (select h1 from h),
  'dokument z chwili wydania jest niezmienny po zmianie danych źródłowych (13, 14)');
select throws_ok($$update documents set snapshot = '{}' where id = (select id from d1)$$, 'P0001', null,
  'kopii nie da się przepisać');

-- strażnik zapisu: wewnętrzne klucze odrzucone na poziomie bazy
select throws_ok($$insert into documents (order_id, type, version, snapshot, actor_id)
  values ((select a from o), 'intake', 99, (select snapshot from d1) || '{"internal":"x"}', '00000000-0000-0000-0000-0000000000a1')$$,
  'SD002', null, 'nieznany klucz najwyższego poziomu odrzucony');
select throws_ok($$insert into documents (order_id, type, version, snapshot, actor_id)
  values ((select a from o), 'intake', 99,
    jsonb_set((select snapshot from d1), '{device,notes}', '"x"'), '00000000-0000-0000-0000-0000000000a1')$$,
  'SD002', null, 'devices.notes odrzucone strażnikiem');
select throws_ok($$insert into documents (order_id, type, version, snapshot, actor_id)
  values ((select a from o), 'release', 99,
    jsonb_set((select snapshot from d1), '{release,notes}', '"x"'), '00000000-0000-0000-0000-0000000000a1')$$,
  'SD002', null, 'order_releases.notes odrzucone strażnikiem');
select throws_ok($$insert into documents (order_id, type, version, snapshot, actor_id)
  values ((select a from o), 'release', 99,
    jsonb_set((select snapshot from d1), '{quality_check}', '{"notes":"x"}'), '00000000-0000-0000-0000-0000000000a1')$$,
  'SD002', null, 'quality_checks.notes odrzucone strażnikiem');

-- uprawnienia
select ok(not has_function_privilege('authenticated', 'private.document_snapshot(uuid,public.document_type)', 'EXECUTE')
  and not has_function_privilege('anon', 'private.guard_document_snapshot()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.keys_within(jsonb,text[])', 'EXECUTE'),
  'funkcje kopii nie są wywoływalne z API');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3', '{}');
set local role authenticated;
select is((select count(*)::int from documents), 0, 'konto bez roli nie widzi dokumentów');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2', '{"role":"employee"}');
set local role authenticated;
select throws_ok($$insert into documents (order_id, type, version, snapshot, actor_id)
  values ((select a from o), 'intake', 98, '{}', '00000000-0000-0000-0000-0000000000a2')$$,
  '42501', null, 'pracownik nie wstawia dokumentów bezpośrednio (12)');

select * from finish();
rollback;

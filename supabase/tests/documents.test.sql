begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A', true),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B', false);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}', true);

-- D20
select lives_ok($$insert into customers (email) values ('tylko@example.test')$$, 'wystarczy sam e-mail');
select lives_ok($$insert into customers (first_name) values ('Ola')$$, 'wystarczy samo imię');
select throws_ok($$insert into customers (notes) values ('nic')$$, '23514', null, 'bez żadnej danej odrzucony');
select throws_ok($$insert into customers (phone) values ('600100200')$$, '23514', null, 'telefon zawsze z numerem znormalizowanym');

create function pg_temp.make(p_key uuid) returns uuid language sql as $$
  select order_id from public.create_service_order(p_key, jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'nie działa',
    'device', jsonb_build_object('type', 'laptop', 'data_policy', 'preserve', 'producer', 'Lenovo',
      'accessories', jsonb_build_array('charger', 'bag')),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'diagnoza'))))
$$;
create temp table o as select pg_temp.make('00000000-0000-0000-0000-0000000000d1') as a,
  pg_temp.make('00000000-0000-0000-0000-0000000000d2') as b;
grant select on o to authenticated;

select results_eq(
  $$select type::text, version, snapshot -> 'customer' ->> 'first_name' from documents where order_id = (select a from o)$$,
  $$values ('intake', 1, 'Ola')$$, 'T23: dokument przyjęcia powstaje ze zleceniem');
select pg_temp.make('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from documents where order_id = (select a from o)), 1, 'ponowienie nie tworzy drugiego dokumentu');

update customers set first_name = 'Alicja' where id = (select customer_id from service_orders where id = (select a from o));
select is((select snapshot -> 'customer' ->> 'first_name' from documents where order_id = (select a from o) and version = 1),
  'Ola', 'T25: zmiana klienta nie zmienia dokumentu');
select lives_ok($$select issue_document((select a from o), 'intake')$$, 'można wystawić nową wersję');
select results_eq(
  $$select version, snapshot -> 'customer' ->> 'first_name' from documents where order_id = (select a from o) order by version$$,
  $$values (1, 'Ola'), (2, 'Alicja')$$, 'nowa wersja ma nowe dane, stara zostaje');
select throws_ok($$select issue_document((select a from o), 'release')$$, 'SD002', null, 'bez wydania nie ma dokumentu wydania');

-- D6
create function pg_temp.check_payload(p_tested boolean) returns jsonb language sql as $$
  select jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e1', 'fault_verified', true,
    'device_tested', p_tested, 'accessories_complete', true, 'data_policy_respected', true, 'notes', '  ok ')
$$;
select throws_ok($$select record_quality_check((select a from o), pg_temp.check_payload(true))$$,
  'SD002', null, 'kontrola tylko w statusie kontroli jakości');
update service_orders set status = 'quality_check' where id = (select a from o);
select is(record_quality_check((select a from o), pg_temp.check_payload(false))::text, 'in_progress',
  'niezaliczona kontrola wraca do realizacji');
update service_orders set status = 'quality_check' where id = (select a from o);
select is(record_quality_check((select a from o), pg_temp.check_payload(true))::text, 'ready_for_pickup',
  'zaliczona kontrola daje „gotowe do odbioru”');
select is((select count(*)::int from quality_checks where order_id = (select a from o)), 2, 'obie kontrole zostają');
select throws_ok($$update quality_checks set notes = 'x'$$, 'P0001', null, 'kontroli nie można zmienić');

-- D7
create function pg_temp.release_payload(p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan Odbiorca',
    'returned_accessories', jsonb_build_array('charger'), 'returned_other', false, 'notes', '') || p_extra
$$;
select throws_ok($$select release_order((select b from o), pg_temp.release_payload())$$,
  'SD002', null, 'nie wydajemy zlecenia w toku');
select throws_ok($$select release_order((select a from o), pg_temp.release_payload('{"recipient_name":"  "}'))$$,
  'SD002', null, 'odbierający wymagany');
select throws_ok($$select release_order((select a from o), pg_temp.release_payload('{"returned_accessories":["mouse"]}'))$$,
  'SD002', null, 'nie można zwrócić akcesorium, którego nie przyjęto');
select throws_ok($$select release_order((select a from o), pg_temp.release_payload('{"employee_id":"00000000-0000-0000-0000-0000000000e2"}'))$$,
  'P0001', null, 'D3: nieaktywny pracownik nie wydaje');
select lives_ok($$select release_order((select a from o), pg_temp.release_payload())$$, 'wydanie');
select is((select status::text from service_orders where id = (select a from o)), 'completed', 'po wydaniu zlecenie zakończone');
select results_eq(
  $$select version, snapshot -> 'release' ->> 'recipient_name', snapshot -> 'quality_check' ->> 'created_at' is not null
    from documents where order_id = (select a from o) and type = 'release'$$,
  $$values (1, 'Jan Odbiorca', true)$$, 'T24: dokument wydania z odbiorcą i kontrolą');
select throws_ok($$select release_order((select a from o), pg_temp.release_payload())$$, 'SD002', null, 'drugie wydanie odrzucone');

-- T31
select change_order_status((select b from o), 'received', 'cancelled', 'klient zrezygnował');
select lives_ok($$select release_order((select b from o), pg_temp.release_payload('{"customer_reason":"Klient zrezygnował z naprawy"}'))$$, 'T31: zwrot po anulowaniu bez kontroli');
select results_eq(
  $$select s.status::text, d.snapshot ->> 'return_reason', d.snapshot -> 'quality_check' = 'null'::jsonb, l.released
    from service_orders s join documents d on d.order_id = s.id and d.type = 'release'
    join order_list l on l.id = s.id where s.id = (select b from o)$$,
  $$values ('cancelled', 'Klient zrezygnował z naprawy', true, true)$$, 'D37: status zostaje, dokument z powodem dla klienta');
select ok((select d.snapshot::text not like '%klient zrezygnował%' from documents d
  where d.order_id = (select b from o) and d.type = 'release'), 'D37: notatka statusu nie trafia do dokumentu');

-- dostęp
select ok(not has_function_privilege('authenticated', 'private.create_service_order_core(uuid,jsonb)', 'EXECUTE'),
  'wewnętrznej funkcji nie da się wywołać z pominięciem dokumentu');
set local role authenticated;
select throws_ok($$insert into order_releases (order_id, employee_id, recipient_name) values ((select a from o), '00000000-0000-0000-0000-0000000000e1', 'x')$$,
  '42501', null, 'admin nie zapisuje wydania bezpośrednio');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","user_metadata":{"role":"admin"}}';
select throws_ok($$select record_quality_check((select a from o), '{}')$$, '42501', null, 'bez roli brak kontroli');
select throws_ok($$select release_order((select a from o), '{}')$$, '42501', null, 'bez roli brak wydania');
select throws_ok($$select issue_document((select a from o), 'intake')$$, '42501', null, 'bez roli brak dokumentu');

select * from finish();
rollback;

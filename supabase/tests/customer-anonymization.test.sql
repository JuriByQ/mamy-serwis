begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'admin@anon.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'prac@anon.pgtap.test', '{"role":"employee"}');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1', '{"role":"admin"}');

create function pg_temp.make(p_name text, p_phone text) returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', p_name, 'last_name', 'Nazwisko', 'phone', p_phone, 'phone_normalized', p_phone,
      'email', p_name || '@anon.pgtap.test', 'notes', 'prywatna notatka'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make('Alicja', '600100200') as a, pg_temp.make('Bartek', '600300400') as b;
create temp table c as select
  (select customer_id from service_orders where id = o.a) as a,
  (select customer_id from service_orders where id = o.b) as b from o;
grant select on o, c to authenticated;

update service_orders set status = 'ready_for_pickup' where id = (select a from o);
select release_order((select a from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan Odbierający'));
select issue_document((select a from o), 'intake');
select issue_document((select a from o), 'release');
update customers set email = 'zmiana@anon.pgtap.test' where id = (select a from c);

-- Uprawnienia i walidacja
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2', '{"role":"employee"}');
set local role authenticated;
select throws_ok($$select anonymize_customer((select a from c), 'powód')$$, '42501', null,
  'pracownik nie anonimizuje');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1', '{"role":"admin"}');
set local role authenticated;
select throws_ok($$select anonymize_customer((select a from c), '  ')$$, 'SD002', null,
  'powód jest wymagany');
select throws_ok($$select anonymize_customer(gen_random_uuid(), 'x')$$, 'SD002', null,
  'nieznany klient');
select throws_ok($$select anonymize_customer((select b from c), 'x')$$, 'SD002', null,
  'otwarte zlecenie blokuje anonimizację');
select lives_ok($$select anonymize_customer((select a from c), 'prośba klienta')$$,
  'admin anonimizuje klienta bez otwartych zleceń');
reset role;

-- Skutki
select is((select last_name from customers where id = (select a from c)), 'Klient zanonimizowany',
  'nazwa zastąpiona znacznikiem');
select is((select count(*)::int from customers where id = (select a from c)
  and first_name is null and phone is null and phone_normalized is null and email is null
  and notes is null and anonymized_at is not null), 1, 'dane kontaktowe i notatka wyczyszczone');
select is((select count(*)::int from customer_history where customer_id = (select a from c)
  and anonymized_at is null), 0, 'cała historia klienta zanonimizowana');
select is((select count(*)::int from customer_history where customer_id = (select a from c)
  and changes::text ~ '(@|600100200|Alicja)'), 0, 'w historii nie zostały wartości');
select is((select count(*)::int from documents where order_id = (select a from o)
  and anonymized_at is null), 0, 'wszystkie wersje dokumentów zanonimizowane');
select is((select count(*)::int from documents where order_id = (select a from o)
  and snapshot::text ~ '(@|600100200|Alicja|Jan Odbierający)'), 0,
  'w migawkach nie zostały dane osobowe');
select is((select count(*)::int from documents where order_id = (select a from o)
  and snapshot ->> 'order_number' <> (select order_number from service_orders where id = (select a from o))),
  0, 'reszta migawki zostaje');
select is((select recipient_name from order_releases where order_id = (select a from o)),
  'Zanonimizowano', 'odbierający zanonimizowany');
select is((select last_name from customers where id = (select b from c)), 'Nazwisko',
  'inny klient bez zmian');
select is((select count(*)::int from audit_logs where entity_id = (select a from c)::text
  and 'customer_anonymized' = any (events) and details ->> 'reason' = 'prośba klienta'), 1,
  'zdarzenie w audycie z powodem');

-- Blokady po anonimizacji
select throws_ok($$update customers set notes = 'x' where id = (select a from c)$$, 'SD002', null,
  'zanonimizowanej karty nie da się edytować');
set local role authenticated;
select throws_ok($$select anonymize_customer((select a from c), 'drugi raz')$$, 'SD002', null,
  'powtórna anonimizacja jest odrzucona');
reset role;
select throws_ok($$update documents set snapshot = '{}' where order_id = (select a from o)$$,
  'P0001', null, 'dokumentu nie da się zmienić inaczej niż anonimizacją');
select throws_ok($$delete from order_releases where order_id = (select a from o)$$,
  'P0001', null, 'wydania nie da się usunąć');
select throws_ok($$update order_releases set recipient_name = 'Ktoś' where order_id = (select a from o)$$,
  'P0001', null, 'wydania nie da się zmienić inaczej niż anonimizacją');

select * from finish();
rollback;

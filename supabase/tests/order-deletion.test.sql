begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'admin@del.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'prac@del.pgtap.test', '{"role":"employee"}');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', '{"role":"admin"}');

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'laptop', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as b, pg_temp.make() as timed,
  pg_temp.make() as other;
grant select on o to authenticated;
select public.start_timer((select timed from o), 'diagnostics', '00000000-0000-0000-0000-0000000000e1');

-- Uprawnienia i walidacja
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', '{"role":"employee"}');
set local role authenticated;
select throws_ok($$select public.delete_order((select a from o), 'powód')$$, '42501', null, 'pracownik nie usuwa');
select throws_ok($$select public.restore_order((select a from o))$$, '42501', null, 'pracownik nie przywraca');
select throws_ok($$delete from service_orders where id = (select a from o)$$, '42501', null, 'bez prawa do DELETE');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', '{"role":"admin"}');
set local role authenticated;
select throws_ok($$select public.delete_order((select a from o), '  ')$$, 'SD002', null, 'powód jest wymagany');
select throws_ok($$select public.delete_order((select a from o), repeat('x', 501))$$, 'SD002', null, 'powód do 500 znaków');
select throws_ok($$select public.delete_order(gen_random_uuid(), 'x')$$, 'SD002', null, 'nieznane zlecenie');
select throws_ok($$select public.delete_order((select timed from o), 'x')$$, 'SD005', null, 'trwający pomiar blokuje usunięcie');

-- Usunięcie
select lives_ok($$select public.delete_order((select a from o), ' Duplikat ')$$, 'admin usuwa w statusie „przyjęte”');
select is((select deletion_reason from service_orders where id = (select a from o)), 'Duplikat', 'powód zapisany bez spacji');
select is((select deleted_by from service_orders where id = (select a from o)),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'zapisany usuwający');
select throws_ok($$select public.delete_order((select a from o), 'x')$$, 'SD002', null, 'drugie usunięcie jest odrzucone');
select is((select count(*)::int from order_list where id = (select a from o)), 0, 'usunięte znika z listy');
select is((select count(*)::int from search_orders('Ola', '') where id = (select a from o)), 0, 'i z wyszukiwarki');
select is((select count(*)::int from deleted_order_list where id = (select a from o)), 1, 'admin widzi je w usuniętych');
select is((select count(*)::int from service_orders where id = (select a from o)), 1, 'admin czyta usunięte zlecenie');

-- Zamrożenie
select throws_ok($$select public.change_order_status((select a from o), 'received', 'waiting_diagnostics', null)$$,
  'SD006', null, 'status usuniętego nie zmienia się');
select throws_ok($$select public.assign_technician((select a from o), '00000000-0000-0000-0000-0000000000e1')$$,
  'SD006', null, 'technik usuniętego nie zmienia się');
select throws_ok($$select public.update_order_details((select a from o), 'high', null)$$,
  'SD006', null, 'priorytet usuniętego nie zmienia się');
select throws_ok($$select public.add_customer_message((select a from o), 'x', null, gen_random_uuid())$$,
  'SD006', null, 'nowe wpisy do usuniętego są odrzucone');

-- Pracownik nie widzi usuniętych
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', '{"role":"employee"}');
set local role authenticated;
select is((select count(*)::int from service_orders where id = (select a from o)), 0, 'pracownik nie widzi usuniętego zlecenia');
select is((select count(*)::int from deleted_order_list), 0, 'ani listy usuniętych');
reset role;

-- Przywrócenie
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', '{"role":"admin"}');
set local role authenticated;
select throws_ok($$select public.restore_order((select b from o))$$, 'SD002', null, 'nie przywraca nieusuniętego');
select lives_ok($$select public.restore_order((select a from o))$$, 'admin przywraca');
select is((select order_number is not null and deleted_at is null and restored_at is not null
  from service_orders where id = (select a from o)), true, 'numer zostaje, deleted_at zerowane');
select is((select count(*)::int from order_list where id = (select a from o)), 1, 'wraca na listę');
select lives_ok($$select public.update_order_details((select a from o), 'urgent', '2027-01-15')$$,
  'po przywróceniu można edytować termin i priorytet');
select is((select reason || '|' || (restored_at is not null)::text from order_deletions
  where order_id = (select a from o)), 'Duplikat|true', 'historia usunięć zachowuje powód');

-- Audyt
reset role;
select ok(exists (select 1 from audit_logs where entity_type = 'service_orders' and entity_id = (select a from o)::text
    and 'order_deleted' = any (events))
  and exists (select 1 from audit_logs where entity_type = 'service_orders' and entity_id = (select a from o)::text
    and 'order_restored' = any (events))
  and not exists (select 1 from audit_logs where entity_type = 'service_orders' and entity_id = (select a from o)::text
    and 'order_deleted' = any (events) and 'order_restored' = any (events)),
  'audyt: osobne zdarzenia usunięcia i przywrócenia');

select * from finish();
rollback;

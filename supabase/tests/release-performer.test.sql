begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'admin@rel.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'prac@rel.pgtap.test', '{"role":"employee"}');
insert into employees (id, name, user_id) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP Własny', '00000000-0000-0000-0000-0000000000d2'),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP Obcy', null);

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1', '{"role":"admin"}');
create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make() as own, pg_temp.make() as foreign_one,
  pg_temp.make() as by_admin;
grant select on o to authenticated;
update service_orders set status = 'ready_for_pickup';

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2', '{"role":"employee"}');
set local role authenticated;
select throws_ok(
  $$select release_order((select foreign_one from o), jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e2', 'recipient_name', 'Jan'))$$,
  '42501', null, 'pracownik nie wydaje jako inny profil');
select is((select count(*)::int from order_releases where order_id = (select foreign_one from o)), 0,
  'odrzucone wydanie niczego nie zapisuje');
select lives_ok(
  $$select release_order((select own from o), jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan'))$$,
  'pracownik wydaje jako własny profil');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1', '{"role":"admin"}');
set local role authenticated;
select lives_ok(
  $$select release_order((select by_admin from o), jsonb_build_object('employee_id', '00000000-0000-0000-0000-0000000000e2', 'recipient_name', 'Jan'))$$,
  'admin wydaje jako dowolny profil');
reset role;
select is((select count(*)::int from order_releases where order_id in
  (select own from o union select by_admin from o)), 2, 'dwa poprawne wydania zapisane');

select * from finish();
rollback;

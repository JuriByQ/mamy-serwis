begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

-- konta: admin, pracownik powiązany z e1, pracownik bez profilu, konto bez roli, rola tylko w user_metadata
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@roles.pgtap.test', '{"role":"admin"}', '{}'),
  ('00000000-0000-0000-0000-0000000000a2', 'prac1@roles.pgtap.test', '{"role":"employee"}', '{}'),
  ('00000000-0000-0000-0000-0000000000a3', 'prac2@roles.pgtap.test', '{"role":"employee"}', '{}'),
  ('00000000-0000-0000-0000-0000000000a4', 'bez@roles.pgtap.test', '{}', '{}'),
  ('00000000-0000-0000-0000-0000000000a5', 'meta@roles.pgtap.test', '{}', '{"role":"employee"}'),
  ('00000000-0000-0000-0000-0000000000a6', 'obca@roles.pgtap.test', '{"role":"owner"}', '{}');
insert into employees (id, name, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A', true),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B', true),
  ('00000000-0000-0000-0000-0000000000e3', 'pgTAP C', false);

create function pg_temp.as_user(p_sub text, p_app jsonb, p_user jsonb default '{}') returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app, 'user_metadata', p_user)::text, true)
$$;
create function pg_temp.admin() returns void language sql as $$
  select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}') $$;
create function pg_temp.emp(p_sub text default '00000000-0000-0000-0000-0000000000a2') returns void language sql as $$
  select pg_temp.as_user(p_sub, '{"role":"employee"}') $$;
create function pg_temp.norole() returns void language sql as $$
  select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4', '{}') $$;

-- powiązanie konta z profilem (admin)
select pg_temp.admin();
select lives_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e1', 'prac1@roles.pgtap.test')$$,
  'admin wiąże konto z profilem');
select is((select user_id::text from employees where id = '00000000-0000-0000-0000-0000000000e1'),
  '00000000-0000-0000-0000-0000000000a2', 'profil ma id konta');
select throws_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e2', 'bez@roles.pgtap.test')$$,
  'SD002', null, 'konto bez roli nie jest wiązane');
select throws_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e2', 'meta@roles.pgtap.test')$$,
  'SD002', null, 'rola z user_metadata nie liczy się');
select throws_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e2', 'nie-ma@roles.pgtap.test')$$,
  'SD002', null, 'nieznane konto');
select throws_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e2', 'prac1@roles.pgtap.test')$$,
  '23505', null, 'jedno konto, jeden profil');
select throws_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e3', 'prac2@roles.pgtap.test')$$,
  'SD002', null, 'nieaktywny profil nie jest wiązany');
select lives_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e2', 'admin@roles.pgtap.test')$$,
  'admin może mieć własny profil');
select lives_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e2', null)$$, 'odłączenie konta');
select is((select user_id from employees where id = '00000000-0000-0000-0000-0000000000e2'), null, 'profil bez konta');

-- predykaty
select is((select private.is_staff()), true, 'admin należy do zespołu');
select pg_temp.emp();
select is(array[(select private.is_staff()), (select private.is_admin())], array[true, false], 'pracownik: zespół tak, admin nie');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a5', '{}', '{"role":"employee"}');
select is((select private.is_staff()), false, 'user_metadata nie daje roli');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a6', '{"role":"owner"}');
select is((select private.is_staff()), false, 'nieznana rola nic nie daje');

-- dane do odczytu przygotowuje admin
select pg_temp.admin();
create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as b;
grant select on o to authenticated;
update customers set last_name = 'Zmieniony' where id = (select customer_id from service_orders where id = (select a from o));

-- odczyt jako pracownik (RLS)
select pg_temp.emp();
set local role authenticated;
select ok((select count(*) from customers) >= 1, 'pracownik widzi klientów');
select ok((select count(*) from service_orders) >= 2, 'pracownik widzi zlecenia');
select ok((select count(*) from employees) >= 3, 'pracownik widzi pracowników');
select ok((select count(*) from service_catalog) >= 1, 'pracownik widzi katalog usług');
select ok((select count(*) from order_status_history) >= 1, 'pracownik widzi historię zlecenia');
select is((select count(*)::int from audit_logs), 0, 'pracownik nie widzi pełnego audytu');
select is((select count(*)::int from customer_history), 0, 'pracownik nie widzi historii danych klienta');
reset role;
select pg_temp.admin();
set local role authenticated;
select ok((select count(*) from audit_logs) >= 1 and (select count(*) from customer_history) >= 1, 'admin widzi audyt i historię klienta');
reset role;
select pg_temp.norole();
set local role authenticated;
select is((select count(*)::int from customers) + (select count(*)::int from service_orders) + (select count(*)::int from employees),
  0, 'konto bez roli nie widzi nic');

-- zapis jako pracownik (RLS)
reset role;
select pg_temp.emp();
set local role authenticated;
select lives_ok($$insert into customers (last_name, phone, phone_normalized) values ('Nowy','700','700')$$, 'pracownik dodaje klienta');
select lives_ok($$update customers set last_name = 'Poprawiony' where last_name = 'Nowy'$$, 'pracownik edytuje klienta');
select throws_ok($$insert into employees (name) values ('Obcy')$$, '42501', null, 'pracownik nie dodaje pracowników');
update employees set is_active = false where id = '00000000-0000-0000-0000-0000000000e1';
select is((select is_active from employees where id = '00000000-0000-0000-0000-0000000000e1'),
  true, 'pracownik nie zmienia pracowników');
select throws_ok($$insert into service_catalog (code, name) values ('x', 'x')$$, '42501', null, 'pracownik nie dodaje usług do katalogu');
select throws_ok($$select public.link_employee_account('00000000-0000-0000-0000-0000000000e2', 'prac2@roles.pgtap.test')$$,
  '42501', null, 'pracownik nie wiąże kont');
reset role;

-- funkcje jako pracownik
select pg_temp.emp();
select lives_ok($$select public.assign_technician((select a from o), '00000000-0000-0000-0000-0000000000e1')$$, 'pracownik przypisuje technika');
select lives_ok($$select public.change_order_status((select a from o), 'received', 'waiting_diagnostics', null)$$, 'pracownik zmienia status');
select lives_ok($$select public.issue_document((select a from o), 'intake')$$, 'pracownik wystawia dokument');
select lives_ok($$select public.record_work_log((select a from o),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e1","activity":"repair","description":"ok"}')$$, 'D34: pracownik zapisuje pracę jako on sam');
select throws_ok($$select public.record_work_log((select a from o),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e2","activity":"repair","description":"ok"}')$$,
  '42501', null, 'D34: nie jako inny pracownik');
select lives_ok($$select public.record_diagnostic((select a from o),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e1","result":"repairable","findings":"a"}')$$, 'D34: diagnostyka jako on sam');
select throws_ok($$select public.record_diagnostic((select a from o),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e2","result":"repairable","findings":"a"}')$$,
  '42501', null, 'D34: diagnostyka nie jako inny pracownik');
create temp table t as select public.start_timer((select a from o), 'testing', '00000000-0000-0000-0000-0000000000e1') as id;
grant select on t to authenticated;
select throws_ok($$select public.start_timer((select a from o), 'repair', '00000000-0000-0000-0000-0000000000e2')$$,
  '42501', null, 'D34: stoper nie dla innego pracownika');
select pg_temp.admin();
create temp table t2 as select public.start_timer((select a from o), 'other', '00000000-0000-0000-0000-0000000000e2') as id;
grant select on t2 to authenticated;
select pg_temp.emp();
select throws_ok($$select public.pause_timer((select id from t2))$$, '42501', null, 'pracownik nie pauzuje cudzego pomiaru');
select throws_ok($$select public.finish_timer((select id from t2), '{"employee_id":"00000000-0000-0000-0000-0000000000e1","description":"x"}')$$,
  '42501', null, 'pracownik nie kończy cudzego pomiaru');
select lives_ok($$select public.pause_timer((select id from t))$$, 'pracownik pauzuje własny pomiar');
select pg_temp.admin();
select lives_ok($$select public.record_work_log((select a from o),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e2","activity":"repair","description":"za kolegę"}')$$, 'admin wskazuje dowolnego pracownika');

-- pracownik bez profilu i konto bez roli
select pg_temp.emp('00000000-0000-0000-0000-0000000000a3');
select throws_ok($$select public.record_work_log((select b from o),
  '{"employee_id":"00000000-0000-0000-0000-0000000000e1","activity":"repair","description":"ok"}')$$,
  '42501', null, 'pracownik bez profilu nie zapisuje jako nikt');
select lives_ok($$select public.assign_technician((select b from o), null)$$, 'pracownik bez profilu pracuje na zleceniach');
select pg_temp.norole();
select throws_ok($$select public.assign_technician((select b from o), null)$$, '42501', null, 'konto bez roli: przypisanie');
select throws_ok($$select public.issue_document((select b from o), 'intake')$$, '42501', null, 'konto bez roli: dokument');

select * from finish();
rollback;

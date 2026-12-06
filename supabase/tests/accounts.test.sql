begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email, raw_app_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@accounts.pgtap.test', '{"role":"admin"}', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'prac@accounts.pgtap.test', '{"role":"employee"}', now()),
  ('00000000-0000-0000-0000-0000000000a4', 'bez@accounts.pgtap.test', '{}', now()),
  ('00000000-0000-0000-0000-0000000000a6', 'obca@accounts.pgtap.test', '{"role":"owner"}', now()),
  ('00000000-0000-0000-0000-0000000000a7', 'nowy@accounts.pgtap.test', '{}', now()),
  ('00000000-0000-0000-0000-0000000000a8', 'niepotwierdzony@accounts.pgtap.test', '{}', null);
insert into employees (id, name, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A', true),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B', true),
  ('00000000-0000-0000-0000-0000000000e3', 'pgTAP C', false),
  ('00000000-0000-0000-0000-0000000000e4', 'pgTAP D', true);

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}');

-- lista kont
select is((select count(*)::int from public.list_accounts() where email like '%@accounts.pgtap.test'), 6,
  'admin widzi konta');
select is((select confirmed from public.list_accounts() where user_id = '00000000-0000-0000-0000-0000000000a8'), false,
  'lista pokazuje niepotwierdzone konto');
select is((select coalesce(role, '') from public.list_accounts() where user_id = '00000000-0000-0000-0000-0000000000a7'), '',
  'nowe konto jest bez roli');

-- zatwierdzenie
select lives_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a7')$$,
  'admin zatwierdza konto i wiąże je z profilem');
select is((select raw_app_meta_data ->> 'role' from auth.users where id = '00000000-0000-0000-0000-0000000000a7'), 'employee',
  'konto bez roli dostaje rolę pracownika');
select is((select user_id::text from employees where id = '00000000-0000-0000-0000-0000000000e1'),
  '00000000-0000-0000-0000-0000000000a7', 'profil ma konto');
select is((select employee_id::text from public.list_accounts() where user_id = '00000000-0000-0000-0000-0000000000a7'),
  '00000000-0000-0000-0000-0000000000e1', 'lista pokazuje powiązany profil');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a8')$$,
  'SD002', null, 'niepotwierdzonego adresu nie zatwierdza się');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a6')$$,
  'SD002', null, 'nieznanej roli nie nadpisuje się');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a7')$$,
  '23505', null, 'jedno konto, jeden profil');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a2')$$,
  'SD002', null, 'profil z kontem trzeba najpierw odłączyć');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000a2')$$,
  'SD002', null, 'nieaktywny profil');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e2', gen_random_uuid())$$,
  'SD002', null, 'nieznane konto');
select throws_ok($$select public.assign_employee_account(gen_random_uuid(), '00000000-0000-0000-0000-0000000000a2')$$,
  'SD002', null, 'nieznany profil');
select lives_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000a1')$$,
  'admin może mieć własny profil');
select is((select raw_app_meta_data ->> 'role' from auth.users where id = '00000000-0000-0000-0000-0000000000a1'), 'admin',
  'rola admina nie jest obniżana');

-- audyt bez adresu
select ok((select 'account_linked' = any (events) and details::text not like '%accounts.pgtap.test%' from audit_logs
  where entity_type = 'employees' and action = 'link_account'
    and entity_id = '00000000-0000-0000-0000-0000000000e1'), 'audyt: powiązanie konta bez adresu e-mail');

-- inni
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2', '{"role":"employee"}');
select throws_ok($$select * from public.list_accounts()$$, '42501', null, 'pracownik nie widzi listy kont');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a4')$$,
  '42501', null, 'pracownik nie zatwierdza kont');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4', '{}');
select throws_ok($$select * from public.list_accounts()$$, '42501', null, 'konto bez roli nie widzi listy kont');
select throws_ok($$select public.assign_employee_account('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a4')$$,
  '42501', null, 'konto bez roli nie zatwierdza kont');
select ok(not has_function_privilege('anon', 'public.list_accounts()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.assign_employee_account(uuid, uuid)', 'EXECUTE'), 'anon nie ma dostępu');
select ok(has_function_privilege('authenticated', 'public.list_accounts()', 'EXECUTE'), 'rola authenticated wywołuje funkcję i dostaje odmowę z wnętrza');

select * from finish();
rollback;

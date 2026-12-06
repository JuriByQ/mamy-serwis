begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@notes.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'prac@notes.pgtap.test', '{"role":"employee"}'),
  ('00000000-0000-0000-0000-0000000000a4', 'bez@notes.pgtap.test', '{}');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}');

create function pg_temp.make() returns uuid language sql as $$
  select order_id from public.create_service_order(gen_random_uuid(), jsonb_build_object(
    'customer', jsonb_build_object('first_name', 'Ola'),
    'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
    'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
    'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))))
$$;
create temp table o as select pg_temp.make() as a, pg_temp.make() as closed;
grant select on o to authenticated;
select change_order_status((select closed from o), 'received', 'cancelled', 'rezygnacja');

create temp table k as select gen_random_uuid() as one, gen_random_uuid() as two, gen_random_uuid() as three;
grant select on k to authenticated;

-- dopisanie
create temp table p as select public.add_note_point((select a from o), 'repair', 'sekretna treść punktu', (select one from k)) as id;
grant select on p to authenticated;
select ok((select id from p) is not null, 'dopisanie zwraca identyfikator');
select is(public.add_note_point((select a from o), 'repair', 'sekretna treść punktu', (select one from k)), (select id from p),
  'ten sam klucz i treść dają ten sam punkt');
select is((select count(*)::int from order_note_points where order_id = (select a from o)), 1, 'ponowienie nie dubluje punktu');
select throws_ok($$select public.add_note_point((select a from o), 'repair', 'inna treść', (select one from k))$$,
  'SD002', null, 'ten sam klucz z inną treścią');
select throws_ok($$select public.add_note_point((select a from o), 'repair', '   ', gen_random_uuid())$$,
  'SD002', null, 'pusta treść');
select throws_ok($$select public.add_note_point((select a from o), 'repair', repeat('a', 301), gen_random_uuid())$$,
  'SD002', null, '301 znaków to za dużo');
select lives_ok($$select public.add_note_point((select a from o), 'testing', repeat('b', 300), gen_random_uuid())$$,
  '300 znaków przechodzi');
create temp table trimmed as select public.add_note_point((select a from o), 'other', '  z odstępami  ', gen_random_uuid()) as id;
select is((select body from order_note_points where id = (select id from trimmed)), 'z odstępami', 'treść jest obcinana');
select throws_ok($$select public.add_note_point(gen_random_uuid(), 'repair', 'x', gen_random_uuid())$$,
  'SD002', null, 'nieznane zlecenie');
select throws_ok($$select public.add_note_point((select closed from o), 'repair', 'x', gen_random_uuid())$$,
  'SD002', null, 'zamknięte zlecenie nie przyjmuje punktów');
select is((select actor_id::text from order_note_points where id = (select id from p)),
  '00000000-0000-0000-0000-0000000000a1', 'autor to zalogowane konto');

-- wycofanie
select lives_ok($$select public.withdraw_note_point((select id from p))$$, 'wycofanie punktu');
select ok((select withdrawn_at is not null and withdrawn_by = '00000000-0000-0000-0000-0000000000a1'
  from order_note_points where id = (select id from p)), 'wycofanie zapisuje czas i konto');
create temp table w as select withdrawn_at from order_note_points where id = (select id from p);
select lives_ok($$select public.withdraw_note_point((select id from p))$$, 'powtórne wycofanie nic nie psuje');
select is((select withdrawn_at from order_note_points where id = (select id from p)), (select withdrawn_at from w),
  'powtórne wycofanie nie zmienia czasu');
select throws_ok($$select public.withdraw_note_point(gen_random_uuid())$$, 'SD002', null, 'nieznany punkt');

-- zamknięcie zlecenia po dopisaniu punktu
update order_note_points set body = body where false;
select throws_ok($$update order_note_points set body = 'zmiana' where id = (select id from p)$$,
  'P0001', null, 'treści nie można zmienić');
select throws_ok($$delete from order_note_points$$, 'P0001', null, 'punktów nie usuwa się');
select throws_ok($$truncate order_note_points$$, 'P0001', null, 'tabeli nie czyści się');

-- audyt bez treści
select ok((select 'note_point_added' = any (events) from audit_logs
  where entity_type = 'order_note_points' and action = 'insert' and entity_id = (select id::text from p)),
  'audyt: dopisanie punktu');
select ok((select 'note_point_withdrawn' = any (events) from audit_logs
  where entity_type = 'order_note_points' and action = 'update' and entity_id = (select id::text from p)),
  'audyt: wycofanie punktu');
select is((select count(*)::int from audit_logs where entity_type = 'order_note_points' and details::text like '%sekretna%'),
  0, 'audyt nie zawiera treści punktu');

-- bezpośredni zapis i dostęp ról
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2', '{"role":"employee"}');
select lives_ok($$select public.add_note_point((select a from o), 'repair', 'od pracownika', (select two from k))$$,
  'pracownik dopisuje punkt');
set local role authenticated;
select ok((select count(*) from order_note_points) >= 1, 'pracownik czyta punkty');
select throws_ok($$insert into order_note_points (order_id, activity, body, request_key)
  values ((select a from o), 'repair', 'x', gen_random_uuid())$$, '42501', null, 'bezpośredni zapis jest zamknięty');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4', '{}');
select throws_ok($$select public.add_note_point((select a from o), 'repair', 'x', gen_random_uuid())$$,
  '42501', null, 'konto bez roli nie dopisuje');
select throws_ok($$select public.withdraw_note_point((select id from p))$$, '42501', null, 'konto bez roli nie wycofuje');
set local role authenticated;
select is((select count(*)::int from order_note_points), 0, 'konto bez roli nie czyta punktów');
reset role;
select ok(not has_table_privilege('anon', 'public.order_note_points', 'SELECT')
  and not has_function_privilege('anon', 'public.add_note_point(uuid, public.work_activity, text, uuid)', 'EXECUTE'),
  'anon nie ma dostępu');

select * from finish();
rollback;

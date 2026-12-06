begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity),
  0, 'RLS włączone na każdej tabeli public');

select is_empty(
  $$select c.relname::text, p from pg_class c
    join pg_namespace n on n.oid = c.relnamespace,
    unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
    where n.nspname = 'public' and c.relkind in ('r','p','v','m') and has_table_privilege('anon', c.oid, p)$$,
  'T30: anon nie ma żadnych uprawnień do tabel');

select is_empty(
  $$select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public','private') and has_function_privilege('anon', p.oid, 'EXECUTE')$$,
  'anon nie wykona żadnej funkcji aplikacji');

-- przyszłe obiekty też nie są domyślnie dostępne
create table public.pgtap_future (id int);
create function public.pgtap_future_fn() returns int language sql as 'select 1';
select ok(not has_table_privilege('anon', 'public.pgtap_future', 'SELECT')
  and not has_table_privilege('authenticated', 'public.pgtap_future', 'SELECT'), 'nowa tabela bez uprawnień');
select ok(not has_function_privilege('anon', 'public.pgtap_future_fn()', 'EXECUTE'), 'nowa funkcja niedostępna dla anon');
drop table public.pgtap_future;
drop function public.pgtap_future_fn();

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into customers (id, last_name, phone, phone_normalized)
  values ('00000000-0000-0000-0000-0000000000c1', 'Testowy', '600100200', '600100200');
insert into audit_logs (action, entity_type, entity_id) values ('test', 'test', '1');

select is_empty(
  $$select t from unnest(array['order_status_history','audit_logs','diagnostics','work_logs','documents']) t
    where not exists (select 1 from pg_trigger g where g.tgrelid = to_regclass('public.' || t)
      and g.tgname in ('append_only', 'append_only_truncate') group by g.tgrelid having count(*) = 2)$$,
  'tabele historyczne mają blokadę zmiany, usuwania i czyszczenia');

select ok(
  (select details::text not like '%600100200%' and details::text not like '%Testowy%'
   from audit_logs where entity_type = 'customers' and action = 'insert'
   and entity_id = '00000000-0000-0000-0000-0000000000c1'),
  'audyt zapisuje wstawienie klienta bez danych osobowych');

select throws_ok($$update audit_logs set action = 'x'$$, 'P0001', null, 'audytu nie można zmienić');
select throws_ok($$delete from audit_logs$$, 'P0001', null, 'audytu nie można usunąć');
select throws_ok($$truncate audit_logs$$, 'P0001', null, 'audytu nie można wyczyścić');

-- zalogowany bez roli, z rolą tylko w user_metadata
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","user_metadata":{"role":"admin"}}';
select is((select count(*)::int from customers), 0, 'user_metadata nie daje dostępu');
select throws_ok($$insert into customers (last_name, phone, phone_normalized) values ('X','1234','1234')$$,
  '42501', null, 'bez roli admina nie ma zapisu');

-- administrator
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}';
select ok((select count(*) >= 1 from customers), 'admin widzi klientów');
select lives_ok($$insert into customers (last_name, phone, phone_normalized) values ('Nowy','700','700')$$, 'admin dodaje klienta');
select lives_ok($$update customers set last_name = 'Zmieniony' where id = '00000000-0000-0000-0000-0000000000c1'$$, 'admin edytuje klienta');
select throws_ok($$delete from customers$$, '42501', null, 'admin nie usuwa klientów');
select throws_ok($$insert into order_status_history (order_id, to_status, actor_id)
  values (gen_random_uuid(), 'received', gen_random_uuid())$$, '42501', null, 'historii nie pisze się bezpośrednio');
select throws_ok($$insert into audit_logs (action, entity_type, entity_id) values ('a','b','c')$$,
  '42501', null, 'audytu nie pisze się bezpośrednio');

select * from finish();
rollback;

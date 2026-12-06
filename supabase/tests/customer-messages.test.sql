begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@msg.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'prac@msg.pgtap.test', '{"role":"employee"}'),
  ('00000000-0000-0000-0000-0000000000a4', 'bez@msg.pgtap.test', '{}');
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
create temp table o as select pg_temp.make() as a, pg_temp.make() as other, pg_temp.make() as closed,
  pg_temp.make() as ready;
grant select on o to authenticated;
select change_order_status((select closed from o), 'received', 'cancelled', 'wewnętrzna-przyczyna');
update service_orders set status = 'ready_for_pickup' where id = (select ready from o);

create function pg_temp.msg(p_order uuid, p_body text, p_corrects uuid default null) returns uuid
language sql as $$ select public.add_customer_message(p_order, p_body, p_corrects, gen_random_uuid()) $$;
create temp table m as select
  pg_temp.msg((select a from o), 'Czekamy na część') as draft,
  pg_temp.msg((select a from o), 'Naprawa zakończona') as pub,
  pg_temp.msg((select a from o), 'Do wycofania') as gone,
  pg_temp.msg((select other from o), 'Cudzy komunikat') as foreign_one;
grant select on m to authenticated;
select public.publish_customer_message((select pub from m));
select public.publish_customer_message((select gone from m));
select public.publish_customer_message((select foreign_one from m));
select public.withdraw_customer_message((select gone from m));

-- dopisanie szkicu
create temp table key as select gen_random_uuid() as k;
select is(public.add_customer_message((select a from o), 'Ten sam', null, (select k from key)),
  public.add_customer_message((select a from o), 'Ten sam', null, (select k from key)),
  'ten sam klucz i treść: ten sam komunikat');
select is((select count(*)::int from order_customer_messages where request_key = (select k from key)), 1,
  'jeden wiersz mimo ponowienia');
select throws_ok($$select public.add_customer_message((select a from o), 'Inna', null, (select k from key))$$,
  'SD002', null, 'klucz użyty z inną treścią');
select throws_ok($$select pg_temp.msg((select a from o), '   ')$$, 'SD002', null, 'pusta treść');
select throws_ok($$select pg_temp.msg((select a from o), repeat('x', 601))$$, 'SD002', null, '601 znaków');
select lives_ok($$select pg_temp.msg((select a from o), repeat('x', 600))$$, '600 znaków przechodzi');
select is((select published_at is null and withdrawn_at is null from order_customer_messages
  where id = (select draft from m)), true, 'nowy komunikat to szkic');

-- publikacja, poprawka, wycofanie
select is((select published_at is not null and published_by = '00000000-0000-0000-0000-0000000000a1'
  from order_customer_messages where id = (select pub from m)), true, 'publikacja ustawia czas i autora');
select lives_ok($$select public.publish_customer_message((select pub from m))$$, 'powtórna publikacja nic nie zmienia');
create temp table fix as select pg_temp.msg((select a from o), 'Naprawa zakończona pomyślnie', (select pub from m)) as id;
select is((select withdrawn_at is null and published_at is not null from order_customer_messages
  where id = (select pub from m)), true, 'poprawka jest szkicem, stara wersja zostaje opublikowana');
select throws_ok($$select pg_temp.msg((select a from o), 'Druga poprawka', (select pub from m))$$,
  'SD002', null, 'poprawia się tylko aktualną wersję');
select throws_ok($$select pg_temp.msg((select a from o), 'x', (select foreign_one from m))$$,
  'SD002', null, 'cudzego komunikatu nie poprawia się');
select throws_ok($$select pg_temp.msg((select a from o), 'x', (select gone from m))$$,
  'SD002', null, 'wycofanego nie poprawia się');
select public.publish_customer_message((select id from fix));
select is((select withdrawn_at is not null from order_customer_messages where id = (select pub from m)), true,
  'publikacja poprawki wycofuje poprzednią wersję');
select throws_ok($$select public.publish_customer_message((select pub from m))$$,
  'SD002', null, 'wycofanej wersji nie publikuje się');
select throws_ok($$select public.publish_customer_message((select gone from m))$$,
  'SD002', null, 'wycofanego nie publikuje się');
select throws_ok($$select public.publish_customer_message(gen_random_uuid())$$, 'SD002', null, 'nieznany komunikat');
select lives_ok($$select public.withdraw_customer_message((select gone from m))$$, 'powtórne wycofanie nic nie zmienia');

-- odrzucona poprawka nie blokuje kolejnej
create temp table re as select pg_temp.msg((select a from o), 'Pierwotny') as base;
create temp table re2 as select pg_temp.msg((select a from o), 'Poprawka 1', (select base from re)) as id;
select throws_ok($$select pg_temp.msg((select a from o), 'Poprawka równoległa', (select base from re))$$,
  'SD002', null, 'jedna aktywna poprawka naraz');
select public.withdraw_customer_message((select id from re2));
select lives_ok($$select pg_temp.msg((select a from o), 'Poprawka 2', (select base from re))$$,
  'po odrzuceniu poprawki można zapisać kolejną');
select throws_ok($$select public.publish_customer_message((select base from re))$$,
  'SD002', null, 'szkic z aktywną poprawką jest nieaktualny');

-- niezmienność
set local role authenticated;
select throws_ok($$insert into order_customer_messages (order_id, body, request_key)
  values ((select a from o), 'x', gen_random_uuid())$$, '42501', null, 'bezpośredni zapis odrzucony');
reset role;
select throws_ok($$update order_customer_messages set body = 'zmiana' where id = (select draft from m)$$,
  'P0001', null, 'treści nie zmienia się');
select throws_ok($$delete from order_customer_messages where id = (select draft from m)$$,
  'P0001', null, 'komunikatu nie usuwa się');
select throws_ok($$truncate order_customer_messages$$, 'P0001', null, 'tabeli nie czyści się');
select throws_ok($$update order_customer_messages set published_at = now() - interval '1 day', published_by = '00000000-0000-0000-0000-0000000000a1'
  where id = (select fix.id from fix)$$, 'P0001', null, 'publikacji nie przestawia się po fakcie');

-- zamknięte zlecenie
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}');
select throws_ok($$select pg_temp.msg((select closed from o), 'Za późno')$$, 'SD002', null, 'zamknięte zlecenie nie przyjmuje komunikatów');

-- wydruk: wybór opublikowanych komunikatów
create function pg_temp.release(p_order uuid, p_print jsonb) returns uuid language sql as $$
  select public.release_order(p_order, jsonb_build_object(
    'employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan', 'print', p_print))
$$;
select throws_ok($$select pg_temp.release((select ready from o), jsonb_build_object('messages', jsonb_build_array((select draft from m))))$$,
  'SD002', null, 'inne zlecenie: komunikat cudzego zlecenia odrzucony');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_object('messages', jsonb_build_array((select draft from m))))$$,
  'SD002', null, 'szkic nie trafia na wydruk');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_object('messages', jsonb_build_array((select gone from m))))$$,
  'SD002', null, 'wycofany nie trafia na wydruk');
select throws_ok($$select pg_temp.release((select a from o), jsonb_build_object('messages', jsonb_build_array((select id from fix), (select id from fix))))$$,
  'SD002', null, 'powtórzenie odrzucone');

-- wybór tego samego zlecenia (status ready_for_pickup ma osobne zlecenie)
create temp table rm as select pg_temp.msg((select ready from o), 'Odbiór do piątku') as pub,
  pg_temp.msg((select ready from o), 'Szkic niewybrany') as draft;
select public.publish_customer_message((select pub from rm));
select lives_ok($$select pg_temp.release((select ready from o), jsonb_build_object('messages', jsonb_build_array((select pub from rm))))$$,
  'wydanie z opublikowanym komunikatem');
create temp table d as select snapshot from documents where order_id = (select ready from o) and type = 'release';
select is((select snapshot -> 'messages' from d), '["Odbiór do piątku"]'::jsonb, 'kopia ma treść wybranego komunikatu');
select ok((select snapshot::text not like '%Szkic niewybrany%' and snapshot::text not like '%actor%' from d),
  'niewybrane szkice i autorzy nie trafiają do kopii');

-- D37: powód zwrotu dla klienta, nie notatka statusu
select lives_ok($$select public.release_order((select closed from o), jsonb_build_object(
  'employee_id', '00000000-0000-0000-0000-0000000000e1', 'recipient_name', 'Jan',
  'customer_reason', 'Klient zrezygnował z naprawy'))$$, 'zwrot z powodem dla klienta');
select is((select snapshot ->> 'return_reason' from documents where order_id = (select closed from o) and type = 'release'),
  'Klient zrezygnował z naprawy', 'kopia zwrotu ma powód dla klienta');
select ok((select snapshot::text not like '%wewnętrzna-przyczyna%' from documents
  where order_id = (select closed from o) and type = 'release'), 'wewnętrzna notatka statusu nie trafia do kopii');
select is((select customer_reason is null from order_releases where order_id = (select ready from o)), true,
  'przy zwykłym wydaniu powód nie jest zapisywany');

-- uprawnienia i audyt
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4', '{}');
select throws_ok($$select pg_temp.msg((select a from o), 'x')$$, '42501', null, 'konto bez roli nie dopisuje');
select throws_ok($$select public.publish_customer_message((select draft from m))$$, '42501', null,
  'konto bez roli nie publikuje');
select ok(not has_function_privilege('anon', 'public.add_customer_message(uuid, text, uuid, uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.publish_customer_message(uuid)', 'EXECUTE'), 'anon nie ma dostępu');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2', '{"role":"employee"}');
select lives_ok($$select pg_temp.msg((select a from o), 'Od pracownika')$$, 'pracownik dopisuje komunikat');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '{"role":"admin"}');
select ok(exists (select 1 from audit_logs where entity_type = 'order_customer_messages' and 'customer_message_added' = any (events))
  and exists (select 1 from audit_logs where entity_type = 'order_customer_messages' and 'customer_message_published' = any (events))
  and exists (select 1 from audit_logs where entity_type = 'order_customer_messages' and 'customer_message_withdrawn' = any (events)),
  'audyt: dopisanie, publikacja i wycofanie');
select is((select count(*)::int from audit_logs where entity_type = 'order_customer_messages'
  and details::text like '%Naprawa zakończona%'), 0, 'treść komunikatu nie trafia do audytu');

select * from finish();
rollback;

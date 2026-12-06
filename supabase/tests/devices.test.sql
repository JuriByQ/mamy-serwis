begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

select results_eq(
  $$select code, name from service_catalog where code in ('repair','upgrade','data_recovery','pc_build') order by code$$,
  $$values ('data_recovery','Odzyskiwanie danych'), ('pc_build','Składanie komputera'), ('repair','Naprawa'), ('upgrade','Upgrade / modernizacja')$$,
  'cztery usługi startowe');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into customers (id, last_name, phone, phone_normalized)
  values ('00000000-0000-0000-0000-0000000000c1', 'Testowy', '600100200', '600100200');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');
insert into service_orders (id, order_number, idempotency_key, request_hash, customer_id, received_by, actor_id, fault_description)
values ('00000000-0000-0000-0000-0000000000f1', 'serwis234628/2099/04/00001', gen_random_uuid(), 'h',
  '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', 'x');

select throws_ok($$insert into devices (order_id, type, data_policy, damage) values ('00000000-0000-0000-0000-0000000000f1','laptop','preserve','{bent_bracket}')$$,
  '23514', null, 'uszkodzenie spoza listy typu odrzucone');
select throws_ok($$insert into devices (order_id, type, data_policy, accessories) values ('00000000-0000-0000-0000-0000000000f1','gpu','not_applicable','{mouse}')$$,
  '23514', null, 'akcesorium spoza listy typu odrzucone');
select lives_ok($$insert into devices (order_id, type, data_policy, damage, accessories) values ('00000000-0000-0000-0000-0000000000f1','desktop','preserve','{cracked_glass}','{mouse,keyboard}')$$,
  'pozycje z listy przyjęte');

select lives_ok($$insert into order_parts (order_id, position, category, name, quantity, supplied_by, unit_price)
  values ('00000000-0000-0000-0000-0000000000f1', 1, 'ram', 'DDR5 16 GB', 2, 'shop', 249.99)$$, 'część z ceną');
select throws_ok($$insert into order_parts (order_id, position, category, name, quantity, supplied_by)
  values ('00000000-0000-0000-0000-0000000000f1', 2, 'cpu', 'x', 0, 'shop')$$, '23514', null, 'ilość co najmniej 1');
select throws_ok($$insert into order_parts (order_id, position, category, name, quantity, supplied_by, unit_price)
  values ('00000000-0000-0000-0000-0000000000f1', 2, 'cpu', 'x', 1, 'client', -1)$$, '23514', null, 'cena nieujemna');
select throws_ok($$insert into order_parts (order_id, position, category, name, quantity, supplied_by)
  values ('00000000-0000-0000-0000-0000000000f1', 1, 'cpu', 'x', 1, 'client')$$, '23505', null, 'pozycja unikalna w zleceniu');
select ok(exists (select 1 from audit_logs where entity_type = 'order_parts' and action = 'insert'), 'części trafiają do audytu');

update service_catalog set is_active = false where code = 'data_recovery';
select throws_ok($$insert into order_services (order_id, service_id, description)
  select '00000000-0000-0000-0000-0000000000f1', id, 'x' from service_catalog where code = 'data_recovery'$$,
  'P0001', null, 'nieaktywnej usługi nie można dodać');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}';
select throws_ok($$insert into order_parts (order_id, position, category, name, quantity, supplied_by)
  values ('00000000-0000-0000-0000-0000000000f1', 9, 'cpu', 'x', 1, 'client')$$, '42501', null, 'części nie pisze się bezpośrednio');

select * from finish();
rollback;

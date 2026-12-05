begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- 13 tabel pierwotnych
select has_table('public', t, 'tabela ' || t)
from unnest(array[
  'customers','employees','service_orders','devices','service_catalog','order_services',
  'monthly_counters','order_status_history','order_assignments','audit_logs','diagnostics',
  'work_logs','documents'
]) as t;

select enum_has_labels('public', 'data_policy',
  array['preserve','erase_allowed','not_applicable'], 'D1: wartości data_policy');
select col_not_null('public', 'devices', 'data_policy', 'data_policy jest wymagane');
select col_hasnt_default('public', 'devices', 'data_policy', 'data_policy bez wartości domyślnej');

-- dane testowe (wycofywane na końcu)
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into customers (id, last_name, phone, phone_normalized)
  values ('00000000-0000-0000-0000-0000000000c1', 'Testowy', '600 100 200', '600100200');
insert into employees (id, name) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A'),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B');
insert into service_orders (id, order_number, idempotency_key, request_hash, customer_id, received_by, actor_id, fault_description)
values ('00000000-0000-0000-0000-0000000000f1', 'serwis234628/2099/01/00001', '00000000-0000-0000-0000-0000000000b1', 'h',
  '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', 'nie działa');
insert into devices (order_id, type, data_policy) values ('00000000-0000-0000-0000-0000000000f1', 'laptop', 'preserve');

select throws_ok($$insert into devices (order_id, type, data_policy) values ('00000000-0000-0000-0000-0000000000f1','gpu','not_applicable')$$,
  '23505', null, 'jedno urządzenie na zlecenie');
select throws_ok($$insert into service_orders (order_number, idempotency_key, request_hash, customer_id, received_by, actor_id, fault_description)
  select 'serwis234628/2099/01/00001', gen_random_uuid(), 'h', customer_id, received_by, actor_id, 'x' from service_orders where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '23505', null, 'numer zlecenia unikalny');
select throws_ok($$insert into service_orders (order_number, idempotency_key, request_hash, customer_id, received_by, actor_id, fault_description)
  select 'serwis234628/2099/01/00002', idempotency_key, 'h', customer_id, received_by, actor_id, 'x' from service_orders where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '23505', null, 'idempotency key unikalny');
select throws_ok($$insert into service_orders (order_number, idempotency_key, request_hash, customer_id, received_by, actor_id, fault_description)
  select 'ABC/1', gen_random_uuid(), 'h', customer_id, received_by, actor_id, 'x' from service_orders where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '23514', null, 'zły format numeru odrzucony');
select throws_ok($$update service_orders set order_number = 'serwis234628/2099/01/00009' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  'P0001', null, 'numer zlecenia niezmienny');

insert into order_assignments (order_id, employee_id, actor_id)
  values ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000a1');
select throws_ok($$insert into order_assignments (order_id, employee_id, actor_id)
  values ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-0000000000a1')$$,
  '23505', null, 'tylko jedno aktywne przypisanie');
select lives_ok($$update order_assignments set unassigned_at = now() where order_id = '00000000-0000-0000-0000-0000000000f1'$$,
  'aktywne przypisanie można zamknąć');
select throws_ok($$update order_assignments set unassigned_at = null where order_id = '00000000-0000-0000-0000-0000000000f1'$$,
  'P0001', null, 'zamkniętego przypisania nie można zmienić');

select throws_ok($$insert into order_status_history (order_id, to_status, reason, actor_id)
  values ('00000000-0000-0000-0000-0000000000f1','cancelled','   ','00000000-0000-0000-0000-0000000000a1')$$,
  '23514', null, 'anulowanie wymaga uzasadnienia');

select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

select is(
  (select count(*)::int from employees where name in ('Wiktor','Łukasz','Kuba','Mateusz') and is_active),
  4, 'czterech pracowników startowych');
select throws_ok($$insert into employees (name) values ('kuba')$$, '23505', null,
  'nazwa unikalna bez względu na wielkość liter');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into customers (id, last_name, phone, phone_normalized)
  values ('00000000-0000-0000-0000-0000000000c1', 'Testowy', '600100200', '600100200');
insert into employees (id, name, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP aktywny', true),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP nieaktywny', false);

prepare new_order(text, uuid, uuid) as
  insert into service_orders (id, order_number, idempotency_key, request_hash, customer_id, received_by, assigned_technician, actor_id, fault_description)
  values (('00000000-0000-0000-0000-0000000000f' || right($1, 1))::uuid, $1, gen_random_uuid(), 'h',
    '00000000-0000-0000-0000-0000000000c1', $2, $3, '00000000-0000-0000-0000-0000000000a1', 'x');

select throws_ok($$execute new_order('serwis234628/2099/02/00001', '00000000-0000-0000-0000-0000000000e2', null)$$,
  'P0001', null, 'D3: nieaktywny nie przyjmuje zlecenia');
select throws_ok($$execute new_order('serwis234628/2099/02/00002', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2')$$,
  'P0001', null, 'D3: nieaktywny nie zostaje technikiem nowego zlecenia');
select lives_ok($$execute new_order('serwis234628/2099/02/00003', '00000000-0000-0000-0000-0000000000e1', null)$$,
  'aktywny przyjmuje zlecenie');
select throws_ok($$update service_orders set assigned_technician = '00000000-0000-0000-0000-0000000000e2' where id = '00000000-0000-0000-0000-0000000000f3'$$,
  'P0001', null, 'D3: nie można przestawić technika na nieaktywnego');

update employees set is_active = false where id = '00000000-0000-0000-0000-0000000000e1';
select lives_ok($$update service_orders set status = 'waiting_diagnostics' where id = '00000000-0000-0000-0000-0000000000f3'$$,
  'D3: stare zlecenie z później zdezaktywowanym pracownikiem nadal działa');
select throws_ok($$insert into order_assignments (order_id, employee_id, actor_id)
  values ('00000000-0000-0000-0000-0000000000f3','00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000a1')$$,
  'P0001', null, 'D3: brak nowego przypisania nieaktywnego');
select throws_ok($$insert into diagnostics (order_id, employee_id, symptoms, tests_performed, findings, recommendations, result, actor_id)
  values ('00000000-0000-0000-0000-0000000000f3','00000000-0000-0000-0000-0000000000e1','a','b','c','d','repairable','00000000-0000-0000-0000-0000000000a1')$$,
  'P0001', null, 'D3: brak nowej diagnostyki nieaktywnego');
select throws_ok($$insert into work_logs (order_id, employee_id, activity, description, actor_id)
  values ('00000000-0000-0000-0000-0000000000f3','00000000-0000-0000-0000-0000000000e1','repair','x','00000000-0000-0000-0000-0000000000a1')$$,
  'P0001', null, 'D3: brak nowej pracy nieaktywnego');

select * from finish();
rollback;

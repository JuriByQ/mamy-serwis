begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');
create temp table payload as select jsonb_build_object(
  'customer', jsonb_build_object('last_name', 'pgTAP', 'phone', '999111222', 'phone_normalized', '999111222'),
  'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
  'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
  'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))) as body;
grant select on payload to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}';

create temp table plain as select * from create_service_order(gen_random_uuid(), (select body from payload));
select results_eq($$select priority::text, due_date from service_orders where id = (select order_id from plain)$$,
  $$values ('normal', null::date)$$, 'D13: domyślnie priorytet normalny i brak terminu');
create temp table urgent as select * from create_service_order(gen_random_uuid(),
  (select body || '{"priority":"urgent","due_date":"2099-03-01"}' from payload));
select results_eq($$select priority::text, due_date from service_orders where id = (select order_id from urgent)$$,
  $$values ('urgent', '2099-03-01'::date)$$, 'D13: priorytet i termin zapisane');
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select body || '{"priority":"zaraz"}' from payload))$$,
  '22P02', null, 'nieznany priorytet odrzucony');
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select body || '{"due_date":"2099-02-30"}' from payload))$$,
  '22008', null, 'nieistniejąca data odrzucona');

select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}', true);

create temp table o as select order_id as a from public.create_service_order(gen_random_uuid(), jsonb_build_object(
  'customer', jsonb_build_object('first_name', 'Ola'),
  'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
  'device', jsonb_build_object('type', 'gpu', 'data_policy', 'not_applicable'),
  'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))));

-- Oś czasu liczy na to, że zdarzenia jednej transakcji mają wspólny czas.
select is((select created_at from order_status_history where order_id = (select a from o)), now(),
  'zwykły wpis ma czas transakcji');

-- Równoczesna transakcja zapisała później, choć ta zaczęła się wcześniej.
insert into order_status_history (order_id, from_status, to_status, actor_id, created_at)
values ((select a from o), 'received', 'waiting_diagnostics', '00000000-0000-0000-0000-0000000000a1',
  now() + interval '5 seconds');
insert into order_status_history (order_id, from_status, to_status, actor_id)
values ((select a from o), 'waiting_diagnostics', 'diagnostics', '00000000-0000-0000-0000-0000000000a1');

select ok((select h.created_at > p.created_at from order_status_history h, order_status_history p
  where h.order_id = (select a from o) and p.order_id = h.order_id
    and h.to_status = 'diagnostics' and p.to_status = 'waiting_diagnostics'),
  'późniejszy wpis nigdy nie ma wcześniejszego czasu');
select is((select string_agg(to_status::text, ' ' order by created_at) from order_status_history
  where order_id = (select a from o)), 'received waiting_diagnostics diagnostics',
  'kolejność po czasie zgodna z kolejnością zapisu');

select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A'),
  ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}', true);

create temp table m (id bigint);
insert into m values (0);
create function pg_temp.mark() returns void language sql as $$
  update m set id = (select coalesce(max(a.id), 0) from public.audit_logs a)
$$;
-- Jedyny wpis o danej tabeli i akcji od znacznika.
create function pg_temp.entry(p_table text, p_action text) returns public.audit_logs language sql as $$
  select a from public.audit_logs a
  where a.id > (select id from m) and a.entity_type = p_table and a.action = p_action
  order by a.id desc limit 1
$$;
create function pg_temp.since() returns text language sql as $$
  select coalesce(string_agg(a.details::text, ' '), '') from public.audit_logs a
  where a.id > (select id from m)
$$;

select pg_temp.mark();
create temp table o as select order_id as a from public.create_service_order(gen_random_uuid(), jsonb_build_object(
  'customer', jsonb_build_object('first_name', 'Zenobia', 'phone', '600 111 222', 'phone_normalized', '600111222'),
  'received_by', '00000000-0000-0000-0000-0000000000e1',
  'technician', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'tajny-opis-usterki',
  'device', jsonb_build_object('type', 'desktop', 'data_policy', 'preserve', 'producer', 'Dell'),
  'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))));
grant select on o to authenticated;
create temp table k as select customer_id as id from service_orders where id = (select a from o);
grant select on k to authenticated;

select is((pg_temp.entry('service_orders', 'insert')).events, array['order_received'], 'zdarzenie: przyjęcie');
select is((pg_temp.entry('documents', 'insert')).events, array['document_issued'], 'zdarzenie: dokument');
select is((pg_temp.entry('order_assignments', 'insert')).events, array['technician_assigned'], 'zdarzenie: przypisanie');

-- Status ------------------------------------------------------------------------
select pg_temp.mark();
select change_order_status((select a from o), 'received', 'waiting_diagnostics', 'tajny-powod');
select is((pg_temp.entry('service_orders', 'update')).events, array['status_changed'], 'zdarzenie: status');
select is((pg_temp.entry('service_orders', 'update')).details #> '{changes,status}',
  '{"old":"received","new":"waiting_diagnostics"}'::jsonb, 'stara i nowa wartość statusu');
select ok((pg_temp.entry('service_orders', 'update')).details -> 'columns' ? 'status', 'lista kolumn zostaje');
select ok(pg_temp.since() not like '%tajny%', 'bez uzasadnienia statusu');

-- Technik -----------------------------------------------------------------------
select pg_temp.mark();
select assign_technician((select a from o), '00000000-0000-0000-0000-0000000000e2');
select is((pg_temp.entry('service_orders', 'update')).details #> '{changes,assigned_technician}',
  '{"old":"00000000-0000-0000-0000-0000000000e1","new":"00000000-0000-0000-0000-0000000000e2"}'::jsonb,
  'stary i nowy technik');
select is((pg_temp.entry('service_orders', 'update')).events, array['technician_changed'], 'zdarzenie: zmiana technika');
select is((pg_temp.entry('order_assignments', 'update')).events, array['technician_unassigned'], 'zdarzenie: zdjęcie');

-- Priorytet, termin i wolny tekst w jednej zmianie ------------------------------
select pg_temp.mark();
update service_orders set priority = 'urgent', due_date = '2099-01-02', fault_description = 'tajny-nowy-opis'
where id = (select a from o);
select is((pg_temp.entry('service_orders', 'update')).events,
  array['priority_changed', 'due_date_changed', 'order_data_changed'], 'kilka zdarzeń naraz');
select is((pg_temp.entry('service_orders', 'update')).details #> '{changes,priority}',
  '{"old":"normal","new":"urgent"}'::jsonb, 'stara i nowa wartość priorytetu');
select ok(pg_temp.since() not like '%tajny%', 'bez opisu usterki');

-- Urządzenie --------------------------------------------------------------------
select pg_temp.mark();
update devices set producer = 'HP', serial_number = 'tajny-numer', notes = 'tajne-uwagi'
where order_id = (select a from o);
select is((pg_temp.entry('devices', 'update')).details -> 'changes',
  '{"producer":{"old":"Dell","new":"HP"}}'::jsonb, 'z urządzenia tylko dane techniczne');
select is((pg_temp.entry('devices', 'update')).events, array['device_data_changed'], 'zdarzenie: urządzenie');
select ok(pg_temp.since() not like '%tajn%', 'bez numeru seryjnego i uwag');

-- Pracownik ---------------------------------------------------------------------
select pg_temp.mark();
update employees set name = 'tajny-pracownik', is_active = false where id = '00000000-0000-0000-0000-0000000000e2';
select is((pg_temp.entry('employees', 'update')).details -> 'changes',
  '{"is_active":{"old":true,"new":false}}'::jsonb, 'nazwisko pracownika bez wartości');

-- Klient ------------------------------------------------------------------------
select pg_temp.mark();
update customers set phone = '700 333 444', phone_normalized = '700333444' where id = (select id from k);
select is((pg_temp.entry('customers', 'update')).events, array['customer_data_changed'], 'zdarzenie: klient');
select ok(pg_temp.since() !~ '(600111222|700333444|600 111|700 333|Zenobia)', 'dane klienta poza audytem');
select is((select changes -> 'phone' from customer_history where customer_id = (select id from k)),
  '{"old":"600 111 222","new":"700 333 444"}'::jsonb, 'D35: historia klienta ze starą i nową wartością');
select is((select actor_id::text from customer_history where customer_id = (select id from k)),
  '00000000-0000-0000-0000-0000000000a1', 'historia klienta zna autora');

select pg_temp.mark();
update customers set phone = phone where id = (select id from k);
select is((select count(*)::int from customer_history where customer_id = (select id from k)), 1,
  'zmiana bez różnicy nie tworzy historii');
select is((pg_temp.entry('customers', 'update')).events, '{}'::text[], 'ani zdarzenia');

-- Niezmienność i anonimizacja ---------------------------------------------------
select throws_ok($$update customer_history set changes = '{}'$$, 'P0001', null, 'historii nie można zmienić');
select throws_ok($$delete from customer_history$$, 'P0001', null, 'ani usunąć');
select throws_ok($$truncate customer_history$$, 'P0001', null, 'ani wyczyścić');
select is(private.anonymize_customer_history((select id from k)), 1, 'anonimizacja jednego wpisu');
select ok((select changes = '{"phone":null,"phone_normalized":null}'::jsonb and anonymized_at is not null
  from customer_history where customer_id = (select id from k)), 'zostają same nazwy pól');
select ok(not has_function_privilege('authenticated', 'private.anonymize_customer_history(uuid)', 'execute'),
  'anonimizacja tylko dla właściciela bazy');

-- Dostęp ------------------------------------------------------------------------
select ok(has_table_privilege('authenticated', 'public.customer_history', 'select')
  and not has_table_privilege('authenticated', 'public.customer_history', 'insert')
  and not has_table_privilege('authenticated', 'public.customer_history', 'update')
  and not has_table_privilege('anon', 'public.customer_history', 'select'), 'tylko odczyt, bez anonima');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from customer_history), 0, 'konto bez roli nie widzi historii');

select * from finish();
rollback;

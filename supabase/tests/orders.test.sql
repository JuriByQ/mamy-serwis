begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- T14, T27: numeracja według czasu warszawskiego (lata odległe, by nie kolidować z danymi)
select is(private.next_order_number('2098-01-10 12:00+00'), 'serwis234628/2098/01/00001', 'T14: pierwszy numer miesiąca');
select is(private.next_order_number('2098-01-31 22:59:59+00'), 'serwis234628/2098/01/00002', 'przed północą w Warszawie to nadal styczeń');
select is(private.next_order_number('2098-01-31 23:00:00+00'), 'serwis234628/2098/02/00001', 'T27: zima, nowy miesiąc od północy w Warszawie');
select is(private.next_order_number('2098-06-30 22:00:00+00'), 'serwis234628/2098/07/00001', 'T27: lato, nowy miesiąc od północy w Warszawie');
update monthly_counters set last_value = 99999 where year = 2098 and month = 7;
select is(private.next_order_number('2098-07-02 12:00+00'), 'serwis234628/2098/07/100000', 'numer powyżej 99999 nie jest obcinany');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name) values
  ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A'), ('00000000-0000-0000-0000-0000000000e2', 'pgTAP B');

create temp table payload as select jsonb_build_object(
  'customer', jsonb_build_object('first_name', null, 'last_name', 'pgTAP Zlecenie', 'phone', '999888777', 'phone_normalized', '999888777', 'email', null, 'notes', null),
  'received_by', '00000000-0000-0000-0000-0000000000e1',
  'technician', '00000000-0000-0000-0000-0000000000e1',
  'fault_description', 'nie włącza się',
  'device', jsonb_build_object('type', 'desktop', 'data_policy', 'not_applicable', 'damage', jsonb_build_array(), 'accessories', jsonb_build_array('mouse')),
  'services', jsonb_build_array(jsonb_build_object('code', 'pc_build', 'description', 'a'), jsonb_build_object('code', 'repair', 'description', 'b')),
  'parts', jsonb_build_array(
    jsonb_build_object('category', 'cpu', 'name', 'CPU', 'quantity', 1, 'serial_number', null, 'supplied_by', 'shop', 'unit_price', 999.99),
    jsonb_build_object('category', 'ram', 'name', 'RAM', 'quantity', 2, 'serial_number', null, 'supplied_by', 'client', 'unit_price', null))
) as body;
create temp table result (step text, order_id uuid, order_number text);
grant select on payload to authenticated;
grant select, insert on result to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","user_metadata":{"role":"admin"}}';
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select body from payload))$$,
  '42501', null, 'bez roli admina nie ma zlecenia');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}';
insert into result select 'first', * from create_service_order('00000000-0000-0000-0000-0000000000b1', (select body from payload));
select ok((select order_number ~ ('^serwis234628/' || to_char(now() at time zone 'Europe/Warsaw', 'YYYY/MM') || '/[0-9]{5,}$') from result where step = 'first'),
  'numer z bieżącego miesiąca w Warszawie');
select results_eq(
  $$select o.status::text, o.actor_id::text, d.type::text, d.accessories,
      (select count(*)::int from order_services s where s.order_id = o.id),
      (select string_agg(p.name, ',' order by p.position) from order_parts p where p.order_id = o.id),
      (select count(*)::int from order_status_history h where h.order_id = o.id and h.from_status is null and h.to_status = 'received'),
      (select count(*)::int from order_assignments a where a.order_id = o.id and a.unassigned_at is null)
    from service_orders o join devices d on d.order_id = o.id where o.id = (select order_id from result where step = 'first')$$,
  $$values ('received', '00000000-0000-0000-0000-0000000000a1', 'desktop', array['mouse'], 2, 'CPU,RAM', 1, 1)$$,
  'zlecenie, urządzenie, usługi, części, historia i przypisanie');
select ok(exists (select 1 from audit_logs where entity_type = 'service_orders'
  and entity_id = (select order_id::text from result where step = 'first') and actor_id = '00000000-0000-0000-0000-0000000000a1'),
  'audyt z autorem');

insert into result select 'retry', * from create_service_order('00000000-0000-0000-0000-0000000000b1', (select body from payload));
select is((select count(distinct (order_id, order_number))::int from result), 1, 'T16: ponowienie zwraca to samo zlecenie');
select is((select count(*)::int from customers where phone_normalized = '999888777'), 1, 'T16: ponowienie nie dodaje klienta');
select throws_ok($$select * from create_service_order('00000000-0000-0000-0000-0000000000b1', (select jsonb_set(body, '{fault_description}', '"inne"') from payload))$$,
  'SD001', null, 'ten sam klucz z inną treścią odrzucony');

create temp table before as select
  (select count(*) from customers) as customers, (select count(*) from service_orders) as orders,
  (select sum(last_value) from monthly_counters) as counter;
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select jsonb_set(body, '{services,1,code}', '"nie_ma"') from payload))$$,
  'SD002', null, 'nieznana usługa nie jest pomijana');
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select jsonb_set(body, '{services}', '[]') from payload))$$,
  'SD002', null, 'bez usług nie ma zlecenia');
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select jsonb_set(body, '{device,type}', '"laptop"') #- '{device,accessories}' from payload))$$,
  'SD002', null, 'składanie tylko dla komputera stacjonarnego');
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select jsonb_set(body, '{services}', '[{"code":"repair","description":"x"}]') from payload))$$,
  'SD002', null, 'części tylko ze składaniem');
select throws_ok($$select * from create_service_order(gen_random_uuid(), (select jsonb_set(body, '{parts,1,quantity}', '0') from payload))$$,
  '23514', null, 'błąd w ostatnim kroku przerywa całość');
select results_eq(
  $$select (select count(*) from customers), (select count(*) from service_orders), (select sum(last_value) from monthly_counters)$$,
  $$select customers, orders, counter from before$$,
  'nieudane próby nie zostawiają danych ani zużytych numerów');

-- T26: anulowanie nie zwalnia numeru
reset role;
update service_orders set status = 'cancelled' where id = (select order_id from result where step = 'first');
set local role authenticated;
insert into result select 'second', * from create_service_order(gen_random_uuid(),
  (select (body - 'technician') from payload));
select ok((select split_part(b.order_number, '/', 4)::int = split_part(a.order_number, '/', 4)::int + 1
  from result a, result b where a.step = 'first' and b.step = 'second'), 'T26: numer anulowanego nie wraca');

-- D4
create temp view second as select order_id from result where step = 'second';
select is(assign_technician((select order_id from second), '00000000-0000-0000-0000-0000000000e1'), true, 'D4: pierwsze przypisanie');
select is(assign_technician((select order_id from second), '00000000-0000-0000-0000-0000000000e1'), false, 'D4: ten sam technik nic nie zmienia');
select assign_technician((select order_id from second), '00000000-0000-0000-0000-0000000000e2');
select assign_technician((select order_id from second), '00000000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from order_assignments where order_id = (select order_id from second)), 3, 'D4: powrót to nowy wpis');
select assign_technician((select order_id from second), null);
select results_eq(
  $$select (select assigned_technician from service_orders where id = (select order_id from second)),
      (select count(*)::int from order_assignments where order_id = (select order_id from second) and unassigned_at is null)$$,
  $$values (null::uuid, 0)$$, 'D4: zdjęcie przypisania zamyka wpis');

reset role;
select throws_ok($$update service_orders set received_at = now() - interval '1 day' where id = (select order_id from result where step = 'second')$$,
  'P0001', null, 'data przyjęcia niezmienna');

select * from finish();
rollback;

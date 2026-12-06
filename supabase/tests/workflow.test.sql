begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'pgtap@servicedesk.test');
insert into employees (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'pgTAP A');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","app_metadata":{"role":"admin"}}', true);

create temp table o as select * from create_service_order(gen_random_uuid(), jsonb_build_object(
  'customer', jsonb_build_object('last_name', 'Wyszukiwalski', 'phone', '+48 987 654 321', 'phone_normalized', '987654321'),
  'received_by', '00000000-0000-0000-0000-0000000000e1', 'fault_description', 'x',
  'device', jsonb_build_object('type', 'laptop', 'data_policy', 'preserve', 'producer', 'Lenovo', 'model', 'ThinkPad_X1', 'serial_number', 'SN-PGTAP-%77'),
  'services', jsonb_build_array(jsonb_build_object('code', 'repair', 'description', 'a'))));
grant select on o to authenticated;

create function pg_temp.allowed(f order_status, t order_status) returns boolean language plpgsql as $$
begin
  update public.service_orders set status = f where id = (select order_id from o);
  begin
    perform public.change_order_status((select order_id from o), f, t, 'powód');
    return true;
  exception when sqlstate 'SD002' or sqlstate 'SD004' then
    return false;
  end;
end $$;

-- T32: pełna tabela 11 x 11
select results_eq(
  $$select f::text || '>' || t::text from unnest(enum_range(null::order_status)) f
    cross join unnest(enum_range(null::order_status)) t where pg_temp.allowed(f, t) order by (f::text || '>' || t::text) collate "C"$$,
  $$select x from unnest(array[
    'received>waiting_diagnostics','received>cancelled',
    'waiting_diagnostics>diagnostics','waiting_diagnostics>cancelled',
    'diagnostics>waiting_customer','diagnostics>waiting_parts','diagnostics>in_progress','diagnostics>uneconomical','diagnostics>cancelled',
    'waiting_customer>in_progress','waiting_customer>uneconomical','waiting_customer>cancelled',
    'waiting_parts>in_progress','waiting_parts>cancelled',
    'in_progress>waiting_parts','in_progress>waiting_customer','in_progress>quality_check','in_progress>cancelled',
    'quality_check>in_progress','quality_check>cancelled']) x order by x collate "C"$$,
  'T32: dozwolone dokładnie przejścia ze specyfikacji');

update service_orders set status = 'diagnostics' where id = (select order_id from o);
select throws_ok($$select change_order_status((select order_id from o), 'diagnostics', 'waiting_customer', '   ')$$,
  'SD002', null, 'D2: oczekiwanie na klienta wymaga notatki');
select throws_ok($$select change_order_status((select order_id from o), 'diagnostics', 'cancelled', null)$$,
  'SD002', null, 'anulowanie wymaga uzasadnienia');
select throws_ok($$select change_order_status((select order_id from o), 'received', 'waiting_diagnostics', null)$$,
  'SD003', null, 'nieaktualny status wyjściowy odrzucony');
select throws_ok($$select change_order_status((select order_id from o), 'diagnostics', 'quality_check', null)$$,
  'SD004', null, 'bez raportu „brak usterki” nie ma kontroli jakości');

insert into diagnostics (order_id, employee_id, symptoms, tests_performed, findings, recommendations, result, actor_id, created_at)
  values ((select order_id from o), '00000000-0000-0000-0000-0000000000e1', 'a','b','c','d','no_fault_found','00000000-0000-0000-0000-0000000000a1', now() - interval '1 minute');
select lives_ok($$select change_order_status((select order_id from o), 'diagnostics', 'quality_check', null)$$,
  'z raportem „brak usterki” przejście działa');
select throws_ok($$select change_order_status((select order_id from o), 'quality_check', 'ready_for_pickup', null)$$,
  'SD004', null, 'gotowe do odbioru dopiero z kontrolą jakości (P0.10)');
update service_orders set status = 'diagnostics' where id = (select order_id from o);
insert into diagnostics (order_id, employee_id, symptoms, tests_performed, findings, recommendations, result, actor_id)
  values ((select order_id from o), '00000000-0000-0000-0000-0000000000e1', 'a','b','c','d','repairable','00000000-0000-0000-0000-0000000000a1');
select throws_ok($$select change_order_status((select order_id from o), 'diagnostics', 'quality_check', null)$$,
  'SD004', null, 'liczy się ostatni raport');

-- T18
select change_order_status((select order_id from o), 'diagnostics', 'waiting_customer', '  akceptacja kosztu ');
select results_eq(
  $$select from_status::text, to_status::text, reason, actor_id::text from order_status_history
    where order_id = (select order_id from o) order by id desc limit 1$$,
  $$values ('diagnostics','waiting_customer','akceptacja kosztu','00000000-0000-0000-0000-0000000000a1')$$,
  'T18: historia z notatką i autorem');
select is((select status::text from service_orders where id = (select order_id from o)), 'waiting_customer', 'status zmieniony');

-- widok i wyszukiwarka
select ok((select reloptions::text like '%security_invoker=true%' from pg_class where oid = 'public.order_list'::regclass),
  'widok respektuje RLS');
set local role authenticated;
select is((select count(*)::int from search_orders('sn-pgtap-%77', '')), 1, 'po numerze seryjnym, bez względu na wielkość liter');
select is((select count(*)::int from search_orders('thinkpad_x1', '')), 1, 'po modelu');
select is((select count(*)::int from search_orders('wyszukiwal', '')), 1, 'po nazwisku');
select is((select count(*)::int from search_orders('654 321', '654321') s where s.id = (select order_id from o)), 1, 'po telefonie');
select is((select count(*)::int from search_orders((select order_number from o), '') ), 1, 'po numerze zlecenia');
select is((select count(*)::int from search_orders('sn_pgtap', '')), 0, 'znaki wieloznaczne są dosłowne');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","user_metadata":{"role":"admin"}}';
select is((select count(*)::int from order_list) + (select count(*)::int from search_orders('wyszukiwal', '')), 0, 'bez roli nic nie widać');

select * from finish();
rollback;

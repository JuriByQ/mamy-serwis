-- ServiceDesk 2.0, E1b: role admin i employee, powiązanie konta z profilem pracownika (D33, D34).
-- Rola nadal tylko z app_metadata. Nie zmieniamy danych, tylko uprawnienia i dwie funkcje pomocnicze.

create function private.is_staff() returns boolean
language sql stable set search_path = ''
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'employee'), false) $$;
grant execute on function private.is_staff() to authenticated;

-- Konto powiązane z profilem pracownika; jedno konto, jeden profil.
alter table public.employees add column user_id uuid unique references auth.users on delete restrict;

-- Aktywny profil zalogowanego konta (null, gdy konto nie ma profilu).
create function private.current_employee_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select e.id from public.employees e where e.user_id = auth.uid() and e.is_active $$;

-- D34: pracownik zapisuje tylko jako własny profil, admin jako dowolny. Brak wskazania sprawdza wywołujący.
create function private.require_performer(p_employee uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_employee is null or private.is_admin() then return; end if;
  if p_employee is distinct from private.current_employee_id() then
    raise exception using errcode = '42501', message = 'Zapisać można tylko jako własny profil pracownika.';
  end if;
end $$;

-- Wiązanie konta z profilem: tylko admin; konto musi mieć rolę w app_metadata; null odłącza konto.
create function public.link_employee_account(p_employee_id uuid, p_email text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid;
  v_role text;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  if p_email is null then
    update public.employees set user_id = null where id = p_employee_id;
    if not found then
      raise exception using errcode = 'SD002', message = 'Nie ma takiego pracownika.';
    end if;
    return;
  end if;
  select u.id, u.raw_app_meta_data ->> 'role' into v_user, v_role
  from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v_user is null or coalesce(v_role, '') not in ('admin', 'employee') then
    raise exception using errcode = 'SD002', message = 'Nie ma konta z rolą dla tego adresu.';
  end if;
  update public.employees set user_id = v_user where id = p_employee_id and is_active;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego aktywnego pracownika.';
  end if;
end $$;
grant execute on function public.link_employee_account(uuid, text) to authenticated;

-- Odczyt: cały zespół, poza pełnym audytem i historią danych klienta (tylko admin).
do $$
declare t text;
begin
  foreach t in array array['customers','employees','service_orders','devices','service_catalog',
    'order_services','monthly_counters','order_status_history','order_assignments',
    'diagnostics','work_logs','documents','order_parts','order_releases','quality_checks','work_timers'] loop
    execute format('drop policy admin_select on public.%I', t);
    execute format('create policy staff_select on public.%I for select to authenticated
      using ((select private.is_staff()))', t);
  end loop;
end $$;

-- Klientów przyjmuje i poprawia cały zespół. Pracownicy i katalog usług zostają dla admina.
drop policy admin_insert on public.customers;
drop policy admin_update on public.customers;
create policy staff_insert on public.customers for insert to authenticated
  with check ((select private.is_staff()));
create policy staff_update on public.customers for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- Funkcje: uprawnienie zespołu zamiast samego admina; D34 w zapisach wykonawcy.
CREATE OR REPLACE FUNCTION public.assign_technician(p_order_id uuid, p_employee_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_current uuid;
  v_status public.order_status;
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.assigned_technician, o.status into v_current, v_status from public.service_orders o
  where o.id = p_order_id for update;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  if v_current is not distinct from p_employee_id then
    return false;
  end if;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie jest zamknięte.';
  end if;
  -- clock_timestamp: transakcja czekająca na blokadę mogła zacząć się przed poprzednią.
  update public.order_assignments set unassigned_at = clock_timestamp()
  where order_id = p_order_id and unassigned_at is null;
  if p_employee_id is not null then
    insert into public.order_assignments (order_id, employee_id, actor_id, assigned_at)
    values (p_order_id, p_employee_id, v_actor, clock_timestamp());
  end if;
  update public.service_orders set assigned_technician = p_employee_id where id = p_order_id;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.change_order_status(p_order_id uuid, p_expected_from order_status, p_to order_status, p_reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  if v_status is distinct from p_expected_from then
    raise exception using errcode = 'SD003', message = 'Status zmienił się w międzyczasie.';
  end if;
  if not exists (select 1 from (values
      ('received', 'waiting_diagnostics'), ('waiting_diagnostics', 'diagnostics'),
      ('diagnostics', 'waiting_customer'), ('diagnostics', 'waiting_parts'),
      ('diagnostics', 'in_progress'), ('diagnostics', 'uneconomical'), ('diagnostics', 'quality_check'),
      ('waiting_customer', 'in_progress'), ('waiting_customer', 'uneconomical'),
      ('waiting_parts', 'in_progress'), ('in_progress', 'waiting_parts'),
      ('in_progress', 'waiting_customer'), ('in_progress', 'quality_check'),
      ('quality_check', 'in_progress'), ('quality_check', 'ready_for_pickup'),
      ('ready_for_pickup', 'completed'),
      ('received', 'cancelled'), ('waiting_diagnostics', 'cancelled'), ('diagnostics', 'cancelled'),
      ('waiting_customer', 'cancelled'), ('waiting_parts', 'cancelled'), ('in_progress', 'cancelled'),
      ('quality_check', 'cancelled')) as t(f, n)
    where t.f = v_status::text and t.n = p_to::text) then
    raise exception using errcode = 'SD002', message = 'Takie przejście nie jest dozwolone.';
  end if;
  if p_to in ('waiting_customer', 'cancelled') and v_reason is null then
    raise exception using errcode = 'SD002', message = 'Ten status wymaga notatki.';
  end if;
  -- Kontrola jakości i wydanie powstaną w P0.10; do tego czasu nie da się ich obejść statusem.
  if p_to in ('ready_for_pickup', 'completed') then
    raise exception using errcode = 'SD004', message = 'Ten krok nie jest jeszcze dostępny.';
  end if;
  if v_status = 'diagnostics' and p_to = 'quality_check' and (
    select d.result from public.diagnostics d where d.order_id = p_order_id
    order by d.created_at desc limit 1) is distinct from 'no_fault_found' then
    raise exception using errcode = 'SD004', message = 'Wymagany raport bez stwierdzonej usterki.';
  end if;

  update public.service_orders set status = p_to where id = p_order_id;
  insert into public.order_status_history (order_id, from_status, to_status, reason, actor_id)
  values (p_order_id, v_status, p_to, v_reason, v_actor);
end $function$;

CREATE OR REPLACE FUNCTION private.create_service_order_core(p_idempotency_key uuid, p_payload jsonb)
 RETURNS TABLE(order_id uuid, order_number text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_actor uuid := auth.uid();
  v_hash text;
  v_existing public.service_orders;
  v_services jsonb := p_payload -> 'services';
  v_parts jsonb := coalesce(p_payload -> 'parts', '[]');
  v_device public.devices;
  v_customer uuid := (p_payload ->> 'customer_id')::uuid;
  v_technician uuid := (p_payload ->> 'technician')::uuid;
  v_building boolean;
  v_id uuid;
  v_number text;
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  if p_idempotency_key is null or jsonb_typeof(p_payload) is distinct from 'object'
     or jsonb_typeof(v_services) is distinct from 'array' or jsonb_typeof(v_parts) <> 'array'
     or jsonb_typeof(p_payload -> 'device') is distinct from 'object' then
    raise exception using errcode = 'SD002', message = 'Niepełne dane zlecenia.';
  end if;

  v_hash := encode(sha256(convert_to(p_payload::text, 'UTF8')), 'hex');
  -- Równoległe ponowienia tego samego żądania czekają na pierwsze.
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key::text, 0));
  select * into v_existing from public.service_orders o where o.idempotency_key = p_idempotency_key;
  if found then
    if v_existing.request_hash <> v_hash then
      raise exception using errcode = 'SD001', message = 'Ten klucz żądania użyto już z inną treścią.';
    end if;
    return query select v_existing.id, v_existing.order_number;
    return;
  end if;

  if jsonb_array_length(v_services) = 0 or jsonb_array_length(v_services) <> (
    select count(distinct s.id) from jsonb_array_elements(v_services) e
    join public.service_catalog s on s.code = e ->> 'code' and s.is_active) then
    raise exception using errcode = 'SD002', message = 'Wybierz dostępne usługi, każdą raz.';
  end if;
  v_building := exists (select 1 from jsonb_array_elements(v_services) e where e ->> 'code' = 'pc_build');
  if v_building and (p_payload -> 'device' ->> 'type') is distinct from 'desktop' then
    raise exception using errcode = 'SD002', message = 'Składanie dotyczy komputera stacjonarnego.';
  end if;
  if not v_building and jsonb_array_length(v_parts) > 0 then
    raise exception using errcode = 'SD002', message = 'Części należą do składania komputera.';
  end if;

  if (v_customer is null) = (jsonb_typeof(p_payload -> 'customer') is distinct from 'object') then
    raise exception using errcode = 'SD002', message = 'Podaj istniejącego albo nowego klienta.';
  end if;
  if v_customer is null then
    insert into public.customers (first_name, last_name, phone, phone_normalized, email, notes)
    select c.first_name, c.last_name, c.phone, c.phone_normalized, c.email, c.notes
    from jsonb_populate_record(null::public.customers, p_payload -> 'customer') c
    returning id into v_customer;
  end if;

  v_number := private.next_order_number(now());
  insert into public.service_orders (order_number, idempotency_key, request_hash, customer_id,
    received_by, assigned_technician, actor_id, fault_description, priority, due_date)
  values (v_number, p_idempotency_key, v_hash, v_customer, (p_payload ->> 'received_by')::uuid,
    v_technician, v_actor, p_payload ->> 'fault_description',
    coalesce(p_payload ->> 'priority', 'normal')::public.order_priority,
    (p_payload ->> 'due_date')::date)
  returning id into v_id;

  v_device := jsonb_populate_record(null::public.devices, p_payload -> 'device');
  insert into public.devices (order_id, type, producer, model, serial_number, operating_system, cpu,
    gpu, motherboard, ram, psu, disk, visual_condition, powers_on, has_access_lock,
    access_data_provided, data_policy, notes, damage, damage_other, accessories, accessories_other)
  values (v_id, v_device.type, v_device.producer, v_device.model, v_device.serial_number,
    v_device.operating_system, v_device.cpu, v_device.gpu, v_device.motherboard, v_device.ram,
    v_device.psu, v_device.disk, v_device.visual_condition, v_device.powers_on,
    v_device.has_access_lock, v_device.access_data_provided, v_device.data_policy, v_device.notes,
    coalesce(v_device.damage, '{}'), v_device.damage_other, coalesce(v_device.accessories, '{}'),
    v_device.accessories_other);

  insert into public.order_services (order_id, service_id, description)
  select v_id, s.id, e ->> 'description'
  from jsonb_array_elements(v_services) e join public.service_catalog s on s.code = e ->> 'code';

  insert into public.order_status_history (order_id, to_status, actor_id)
  values (v_id, 'received', v_actor);

  if v_technician is not null then
    insert into public.order_assignments (order_id, employee_id, actor_id)
    values (v_id, v_technician, v_actor);
  end if;

  insert into public.order_parts (order_id, position, category, name, quantity, serial_number,
    supplied_by, unit_price)
  select v_id, e.position, p.category, p.name, p.quantity, p.serial_number, p.supplied_by, p.unit_price
  from jsonb_array_elements(v_parts) with ordinality as e(value, position),
    lateral jsonb_populate_record(null::public.order_parts, e.value) p;

  return query select v_id, v_number;
end $function$;

CREATE OR REPLACE FUNCTION public.issue_document(p_order_id uuid, p_type document_type, p_print jsonb DEFAULT NULL::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
  v_snapshot jsonb;
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  -- Blokada zlecenia porządkuje numery wersji.
  perform 1 from public.service_orders o where o.id = p_order_id for update;
  if not found or p_type is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  if p_type = 'release'
     and not exists (select 1 from public.order_releases r where r.order_id = p_order_id) then
    raise exception using errcode = 'SD002', message = 'Najpierw zapisz wydanie.';
  end if;
  if p_type = 'intake' and jsonb_typeof(p_print) <> 'null' then
    raise exception using errcode = 'SD002', message = 'Przyjęcie nie ma wyboru treści.';
  end if;
  v_snapshot := private.document_snapshot(p_order_id, p_type);
  if p_type = 'release' then
    v_snapshot := v_snapshot || private.print_selection(p_order_id, nullif(p_print, 'null'));
  end if;
  insert into public.documents (order_id, type, version, snapshot, actor_id)
  select p_order_id, p_type, coalesce(max(d.version), 0) + 1, v_snapshot, v_actor
  from public.documents d where d.order_id = p_order_id and d.type = p_type
  returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION private.open_order_for_timer(p_order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_status public.order_status;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje pomiarów.';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.record_diagnostic(p_order_id uuid, p_payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_employee uuid := (p_payload ->> 'employee_id')::uuid;
  v_result public.diagnostic_result := (p_payload ->> 'result')::public.diagnostic_result;
  v_corrects uuid := (p_payload ->> 'corrects_id')::uuid;
  v_id uuid;
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  perform private.require_performer(v_employee);
  -- Blokada zlecenia porządkuje raporty i chroni przed zamknięciem w trakcie zapisu.
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje raportów.';
  end if;
  if v_employee is null or v_result is null then
    raise exception using errcode = 'SD002', message = 'Podaj technika i wynik.';
  end if;
  -- Poprawia się tylko ostatni raport, więc „ostatni wynik” jest jednoznaczny.
  if v_corrects is not null and v_corrects is distinct from (
    select d.id from public.diagnostics d where d.order_id = p_order_id
    order by d.created_at desc limit 1) then
    raise exception using errcode = 'SD002', message = 'Poprawić można tylko ostatni raport.';
  end if;

  insert into public.diagnostics (order_id, employee_id, symptoms, tests_performed, findings,
    recommendations, result, corrects_id, actor_id, created_at)
  values (p_order_id, v_employee,
    btrim(coalesce(p_payload ->> 'symptoms', '')),
    btrim(coalesce(p_payload ->> 'tests_performed', '')),
    btrim(coalesce(p_payload ->> 'findings', '')),
    btrim(coalesce(p_payload ->> 'recommendations', '')),
    v_result, v_corrects, v_actor, clock_timestamp())
  returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.record_quality_check(p_order_id uuid, p_payload jsonb)
 RETURNS order_status
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_notes text := nullif(btrim(coalesce(p_payload ->> 'notes', '')), '');
  v_passed boolean;
  v_next public.order_status;
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  perform private.require_performer((p_payload ->> 'employee_id')::uuid);
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is distinct from 'quality_check' then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie czeka na kontrolę jakości.';
  end if;
  insert into public.quality_checks (order_id, employee_id, fault_verified, device_tested,
    accessories_complete, data_policy_respected, notes, actor_id)
  values (p_order_id, (p_payload ->> 'employee_id')::uuid,
    coalesce((p_payload ->> 'fault_verified')::boolean, false),
    coalesce((p_payload ->> 'device_tested')::boolean, false),
    coalesce((p_payload ->> 'accessories_complete')::boolean, false),
    coalesce((p_payload ->> 'data_policy_respected')::boolean, false),
    v_notes, v_actor)
  returning passed into v_passed;

  v_next := case when v_passed then 'ready_for_pickup' else 'in_progress' end;
  update public.service_orders set status = v_next where id = p_order_id;
  insert into public.order_status_history (order_id, from_status, to_status, reason, actor_id)
  values (p_order_id, v_status, v_next,
    case when not v_passed then concat_ws(': ', 'Kontrola jakości niezaliczona', v_notes) end,
    v_actor);
  return v_next;
end $function$;

CREATE OR REPLACE FUNCTION public.record_work_log(p_order_id uuid, p_payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_employee uuid := (p_payload ->> 'employee_id')::uuid;
  v_activity public.work_activity := (p_payload ->> 'activity')::public.work_activity;
  v_description text := btrim(coalesce(p_payload ->> 'description', ''));
  v_minutes integer := (p_payload ->> 'minutes')::integer;
  v_corrects uuid := (p_payload ->> 'corrects_id')::uuid;
  v_id uuid;
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  perform private.require_performer(v_employee);
  -- Blokada zlecenia porządkuje wpisy i chroni przed zamknięciem w trakcie zapisu.
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje wpisów.';
  end if;
  if v_employee is null or v_activity is null or v_description = '' or v_minutes <= 0 then
    raise exception using errcode = 'SD002', message = 'Niepełny wpis.';
  end if;
  -- Poprawia się tylko aktualną wersję wpisu, więc łańcuch korekt się nie rozgałęzia.
  if v_corrects is not null and not exists (
    select 1 from public.work_logs w
    where w.id = v_corrects and w.order_id = p_order_id
      and not exists (select 1 from public.work_logs c where c.corrects_id = w.id)) then
    raise exception using errcode = 'SD002', message = 'Tego wpisu nie można poprawić.';
  end if;

  insert into public.work_logs (order_id, employee_id, activity, description, minutes,
    corrects_id, actor_id, created_at)
  values (p_order_id, v_employee, v_activity, v_description, v_minutes, v_corrects, v_actor,
    clock_timestamp())
  returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.release_order(p_order_id uuid, p_payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_recipient text := btrim(coalesce(p_payload ->> 'recipient_name', ''));
  v_returned text[];
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status not in ('ready_for_pickup', 'cancelled', 'uneconomical')
     or exists (select 1 from public.order_releases r where r.order_id = p_order_id) then
    raise exception using errcode = 'SD002', message = 'Tego zlecenia nie można teraz wydać.';
  end if;
  if v_recipient = ''
     or jsonb_typeof(coalesce(p_payload -> 'returned_accessories', '[]')) <> 'array' then
    raise exception using errcode = 'SD002', message = 'Niepełne dane wydania.';
  end if;
  v_returned := array(
    select jsonb_array_elements_text(coalesce(p_payload -> 'returned_accessories', '[]')));
  if not v_returned <@ coalesce(
      (select d.accessories from public.devices d where d.order_id = p_order_id), '{}') then
    raise exception using errcode = 'SD002', message = 'Tego akcesorium nie przyjęto.';
  end if;

  insert into public.order_releases (order_id, employee_id, recipient_name, returned_accessories,
    returned_other, notes, actor_id)
  values (p_order_id, (p_payload ->> 'employee_id')::uuid, v_recipient, v_returned,
    coalesce((p_payload ->> 'returned_other')::boolean, false),
    nullif(btrim(coalesce(p_payload ->> 'notes', '')), ''), v_actor);

  if v_status = 'ready_for_pickup' then
    update public.service_orders set status = 'completed' where id = p_order_id;
    insert into public.order_status_history (order_id, from_status, to_status, actor_id)
    values (p_order_id, v_status, 'completed', v_actor);
  end if;
  return public.issue_document(p_order_id, 'release', p_payload -> 'print');
end $function$;

CREATE OR REPLACE FUNCTION public.start_timer(p_order_id uuid, p_activity work_activity, p_employee_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
  perform private.open_order_for_timer(p_order_id);
  perform private.require_performer(p_employee_id);
  if p_activity is null then
    raise exception using errcode = 'SD002', message = 'Wybierz krok.';
  end if;
  update public.work_timers t set running_since = coalesce(t.running_since, clock_timestamp())
  where t.order_id = p_order_id and t.activity = p_activity and t.closed_at is null
    and (private.is_admin() or t.employee_id = private.current_employee_id())
  returning t.id into v_id;
  if v_id is null then
    if p_employee_id is null then
      raise exception using errcode = 'SD002', message = 'Wybierz technika.';
    end if;
    insert into public.work_timers (order_id, employee_id, activity, running_since)
    values (p_order_id, p_employee_id, p_activity, clock_timestamp())
    returning id into v_id;
  end if;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION private.lock_timer(p_timer_id uuid)
 RETURNS work_timers
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_timer public.work_timers;
begin
  -- Przy nieznanym identyfikatorze i tak najpierw sprawdzana jest rola.
  perform private.open_order_for_timer(
    (select t.order_id from public.work_timers t where t.id = p_timer_id));
  select * into v_timer from public.work_timers t where t.id = p_timer_id for update;
  perform private.require_performer(v_timer.employee_id);
  if v_timer.closed_at is not null then
    raise exception using errcode = 'SD002', message = 'Pomiar jest już zakończony.';
  end if;
  return v_timer;
end $function$;

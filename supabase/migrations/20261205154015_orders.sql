-- ServiceDesk 2.0, P0.7: numeracja, tworzenie zleceń, przypisania (D4).
-- Błędy: 42501 brak uprawnień, SD001 klucz użyty z inną treścią, SD002 błędne dane.

-- Numer z licznika miesięcznego. Wiersz licznika blokuje równoległe transakcje
-- do końca tej, więc dwa zlecenia nie dostaną tego samego numeru.
create function private.next_order_number(p_at timestamptz) returns text
language plpgsql set search_path = ''
as $$
declare
  local_time timestamp := p_at at time zone 'Europe/Warsaw';
  v_year integer := extract(year from local_time);
  v_month integer := extract(month from local_time);
  v_value integer;
begin
  insert into public.monthly_counters as c (year, month, last_value)
  values (v_year, v_month, 1)
  on conflict (year, month) do update set last_value = c.last_value + 1
  returning c.last_value into v_value;
  return format('serwis234628/%s/%s/%s', v_year, lpad(v_month::text, 2, '0'),
    case when v_value < 100000 then lpad(v_value::text, 5, '0') else v_value::text end);
end $$;

create function public.create_service_order(p_idempotency_key uuid, p_payload jsonb)
returns table (order_id uuid, order_number text)
language plpgsql security definer set search_path = ''
as $$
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
  if v_actor is null or not private.is_admin() then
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
    received_by, assigned_technician, actor_id, fault_description)
  values (v_number, p_idempotency_key, v_hash, v_customer, (p_payload ->> 'received_by')::uuid,
    v_technician, v_actor, p_payload ->> 'fault_description')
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
end $$;

-- D4: ten sam technik nic nie zmienia, powrót to nowy wpis, null zdejmuje przypisanie.
create function public.assign_technician(p_order_id uuid, p_employee_id uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_current uuid;
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.assigned_technician into v_current from public.service_orders o
  where o.id = p_order_id for update;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  if v_current is not distinct from p_employee_id then
    return false;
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
end $$;

revoke execute on function public.create_service_order(uuid, jsonb) from public, anon;
revoke execute on function public.assign_technician(uuid, uuid) from public, anon;
grant execute on function public.create_service_order(uuid, jsonb) to authenticated;
grant execute on function public.assign_technician(uuid, uuid) to authenticated;

create or replace function private.guard_order() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if (new.id, new.order_number, new.idempotency_key, new.request_hash, new.actor_id, new.created_at,
      new.received_at, new.received_by)
     is distinct from
     (old.id, old.order_number, old.idempotency_key, old.request_hash, old.actor_id, old.created_at,
      old.received_at, old.received_by) then
    raise exception 'Numer i dane przyjęcia zlecenia są niezmienne.';
  end if;
  new.updated_at := now();
  return new;
end $$;

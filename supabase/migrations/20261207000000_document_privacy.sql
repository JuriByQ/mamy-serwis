-- Dokument klienta jest osobnym, ograniczonym obiektem danych.
-- Zasada: wewnętrzne domyślnie, publiczne tylko po świadomym wyborze.
--
-- Wcześniej snapshot kopiował cały wiersz urządzenia (z `notes`), a do dokumentu wydania
-- trafiały `order_releases.notes` i `quality_checks.notes` bez żadnego wyboru.
-- Migracja jest addytywna: nie zmienia zapisanych dokumentów (są niezmienne), tylko to,
-- co trafia do nowych. Starsze snapshoty zachowują pola, ale aplikacja ich nie wyświetla.

-- Czy obiekt ma wyłącznie dozwolone klucze (pusty lub `null` jest dozwolony).
create function private.keys_within(p_object jsonb, p_allowed text[]) returns boolean
language sql immutable set search_path = ''
as $$
  select p_object is null or jsonb_typeof(p_object) <> 'object' or not exists (
    select 1 from jsonb_object_keys(p_object) k where k <> all (p_allowed))
$$;
revoke execute on function private.keys_within(jsonb, text[]) from public, anon, authenticated;

create or replace function private.document_snapshot(p_order_id uuid, p_type public.document_type)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'order_number', o.order_number,
    'received_at', o.received_at,
    'issued_at', now(),
    'status', o.status,
    'fault_description', o.fault_description,
    'received_by', receiver.name,
    'customer', jsonb_build_object('first_name', c.first_name, 'last_name', c.last_name,
      'phone', c.phone, 'email', c.email),
    -- Jawna lista pól; bez `notes` (uwagi wewnętrzne) i bez identyfikatorów.
    'device', jsonb_build_object(
      'type', d.type, 'producer', d.producer, 'model', d.model,
      'serial_number', d.serial_number, 'operating_system', d.operating_system,
      'cpu', d.cpu, 'gpu', d.gpu, 'motherboard', d.motherboard, 'ram', d.ram,
      'psu', d.psu, 'disk', d.disk, 'visual_condition', d.visual_condition,
      'powers_on', d.powers_on, 'has_access_lock', d.has_access_lock,
      'access_data_provided', d.access_data_provided, 'data_policy', d.data_policy,
      'damage', to_jsonb(d.damage), 'damage_other', d.damage_other,
      'accessories', to_jsonb(d.accessories), 'accessories_other', d.accessories_other),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.name, 'description', i.description) order by s.name)
      from public.order_services i join public.service_catalog s on s.id = i.service_id
      where i.order_id = o.id), '[]'),
    'parts', coalesce((
      select jsonb_agg(jsonb_build_object('position', p.position, 'category', p.category,
        'name', p.name, 'quantity', p.quantity, 'serial_number', p.serial_number,
        'supplied_by', p.supplied_by, 'unit_price', p.unit_price) order by p.position)
      from public.order_parts p where p.order_id = o.id), '[]'),
    -- Bez `notes`: uwagi przy wydaniu są wewnętrzne. Tekst dla klienta idzie przez komunikaty.
    'release', (
      select jsonb_build_object('released_at', r.released_at, 'released_by', e.name,
        'recipient_name', r.recipient_name, 'returned_accessories', to_jsonb(r.returned_accessories),
        'returned_other', r.returned_other)
      from public.order_releases r join public.employees e on e.id = r.employee_id
      where r.order_id = o.id and p_type = 'release'),
    -- Tylko fakt i data zaliczonej kontroli: bez uwag i bez autora.
    'quality_check', (
      select jsonb_build_object('created_at', q.created_at)
      from public.quality_checks q
      where q.order_id = o.id and q.passed and p_type = 'release' and o.status = 'completed'
      order by q.created_at desc limit 1),
    'return_reason', (
      select r.customer_reason from public.order_releases r
      where r.order_id = o.id and p_type = 'release' and o.status in ('cancelled', 'uneconomical')))
  from public.service_orders o
  join public.customers c on c.id = o.customer_id
  join public.employees receiver on receiver.id = o.received_by
  left join public.devices d on d.order_id = o.id
  where o.id = p_order_id
$$;
revoke execute on function private.document_snapshot(uuid, public.document_type)
  from public, anon, authenticated;

-- Strażnik zapisu: nowy dokument może mieć tylko znane, publiczne klucze. Wyzwalacz tylko
-- na INSERT, więc anonimizacja starszych dokumentów (UPDATE) nadal działa.
create function private.guard_document_snapshot() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_part jsonb;
begin
  if jsonb_typeof(new.snapshot) <> 'object'
     or not private.keys_within(new.snapshot, array['order_number', 'received_at', 'issued_at',
       'status', 'fault_description', 'received_by', 'customer', 'device', 'services', 'parts',
       'release', 'quality_check', 'return_reason', 'print', 'work', 'diagnosis', 'notes',
       'messages'])
     or not private.keys_within(new.snapshot -> 'customer',
       array['first_name', 'last_name', 'phone', 'email'])
     or not private.keys_within(new.snapshot -> 'device', array['type', 'producer', 'model',
       'serial_number', 'operating_system', 'cpu', 'gpu', 'motherboard', 'ram', 'psu', 'disk',
       'visual_condition', 'powers_on', 'has_access_lock', 'access_data_provided', 'data_policy',
       'damage', 'damage_other', 'accessories', 'accessories_other'])
     or not private.keys_within(new.snapshot -> 'release', array['released_at', 'released_by',
       'recipient_name', 'returned_accessories', 'returned_other'])
     or not private.keys_within(new.snapshot -> 'quality_check', array['created_at'])
     or not private.keys_within(new.snapshot -> 'diagnosis', array['findings', 'recommendations'])
  then
    raise exception using errcode = 'SD002', message = 'Dokument zawiera dane niedozwolone na wydruku.';
  end if;
  for v_part in select * from jsonb_array_elements(
    case when jsonb_typeof(new.snapshot -> 'parts') = 'array' then new.snapshot -> 'parts' else '[]' end)
  loop
    if not private.keys_within(v_part, array['position', 'category', 'name', 'quantity',
      'serial_number', 'supplied_by', 'unit_price']) then
      raise exception using errcode = 'SD002', message = 'Dokument zawiera dane niedozwolone na wydruku.';
    end if;
  end loop;
  return new;
end $$;
revoke execute on function private.guard_document_snapshot() from public, anon, authenticated;

create trigger a_guard_document_snapshot before insert on public.documents
  for each row execute function private.guard_document_snapshot();

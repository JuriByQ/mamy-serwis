-- ServiceDesk 2.0, E4: usunięcie logiczne zlecenia (D38) oraz edycja terminu, priorytetu i urządzenia.
-- Usuwa i przywraca tylko admin, w każdym statusie, z powodem (1-500 znaków). Trwający pomiar czasu
-- trzeba najpierw zakończyć (SD005). Usunięte zlecenie znika z list i wyszukiwarki, a w bazie nie da się
-- go zmienić ani dopisać do niego wpisów (SD006). Fizyczne usunięcie jest zablokowane.
-- Błędy: 42501 brak uprawnień, SD002 niedozwolone, SD005 trwa pomiar czasu, SD006 zlecenie usunięte.

alter table public.service_orders
  add column deleted_at timestamptz,
  add column deleted_by uuid references auth.users on delete restrict,
  add column deletion_reason text check (deletion_reason is null or char_length(deletion_reason) between 1 and 500),
  add column restored_at timestamptz,
  add constraint service_orders_deleted check (
    (deleted_at is null) = (deleted_by is null) and (deleted_at is null) = (deletion_reason is null));
create index service_orders_deleted on public.service_orders (deleted_at) where deleted_at is not null;

-- Historia usunięć: powód zostaje także po przywróceniu. Tylko admin, bez zmian poza jednorazowym przywróceniem.
create table public.order_deletions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  deleted_at timestamptz not null,
  deleted_by uuid not null references auth.users on delete restrict,
  reason text not null check (char_length(reason) between 1 and 500),
  restored_at timestamptz,
  restored_by uuid references auth.users on delete restrict,
  constraint order_deletions_restored check ((restored_at is null) = (restored_by is null))
);
create index order_deletions_order on public.order_deletions (order_id, deleted_at);

create function private.guard_order_deletion() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op <> 'UPDATE' or old.restored_at is not null
     or (new.id, new.order_id, new.deleted_at, new.deleted_by, new.reason)
        is distinct from (old.id, old.order_id, old.deleted_at, old.deleted_by, old.reason) then
    raise exception using errcode = 'SD002', message = 'Historia usunięć jest niezmienna.';
  end if;
  return new;
end $$;
create trigger guard_order_deletion before update or delete on public.order_deletions
  for each row execute function private.guard_order_deletion();
create trigger guard_order_deletion_truncate before truncate on public.order_deletions
  for each statement execute function private.reject_change();

alter table public.order_deletions enable row level security;
revoke all on public.order_deletions from anon, authenticated;
grant select on public.order_deletions to authenticated;
create policy admin_select on public.order_deletions for select to authenticated
  using ((select private.is_admin()));

-- Odczyt: pracownik nie widzi usuniętych zleceń; admin widzi je do przywrócenia.
drop policy staff_select on public.service_orders;
create policy staff_select on public.service_orders for select to authenticated
  using ((select private.is_staff()) and (deleted_at is null or (select private.is_admin())));

-- Bez fizycznego usunięcia zlecenia.
create trigger no_delete before delete on public.service_orders
  for each row execute function private.reject_change();
create trigger no_truncate before truncate on public.service_orders
  for each statement execute function private.reject_change();

-- Usunięte zlecenie jest zamrożone: zmiana jego wiersza i nowe wpisy podrzędne są odrzucane.
create function private.reject_deleted_order() returns trigger
language plpgsql set search_path = ''
as $$
declare v_id uuid;
begin
  if tg_table_name = 'service_orders' then
    if old.deleted_at is not null and new.deleted_at is not null then
      raise exception using errcode = 'SD006', message = 'Zlecenie jest usunięte.';
    end if;
    return new;
  end if;
  v_id := (to_jsonb(new) ->> 'order_id')::uuid;
  if exists (select 1 from public.service_orders o where o.id = v_id and o.deleted_at is not null) then
    raise exception using errcode = 'SD006', message = 'Zlecenie jest usunięte.';
  end if;
  return new;
end $$;
create trigger a_reject_deleted before update on public.service_orders
  for each row execute function private.reject_deleted_order();
do $$
declare t text;
begin
  foreach t in array array['devices', 'order_services', 'order_parts', 'order_status_history',
    'order_assignments', 'diagnostics', 'work_logs', 'quality_checks', 'order_releases', 'documents',
    'work_timers', 'order_note_points', 'order_customer_messages'] loop
    execute format('create trigger a_reject_deleted before insert or update on public.%I
      for each row execute function private.reject_deleted_order()', t);
  end loop;
end $$;

-- Lista i wyszukiwarka pomijają usunięte; osobny widok dla admina.
create or replace view public.order_list with (security_invoker = true) as
select o.id, o.order_number, o.status, o.priority, o.due_date, o.received_at,
  (o.received_at at time zone 'Europe/Warsaw')::date as received_day,
  o.assigned_technician, e.name as technician_name,
  c.id as customer_id,
  coalesce(nullif(concat_ws(' ', c.first_name, c.last_name), ''), c.email, c.phone) as customer_name,
  c.last_name as customer_last_name, c.phone, c.phone_normalized,
  d.type as device_type, concat_ws(' ', d.producer, d.model) as device_name, d.serial_number,
  c.email as customer_email,
  exists (select 1 from public.order_releases r where r.order_id = o.id) as released
from public.service_orders o
join public.customers c on c.id = o.customer_id
left join public.devices d on d.order_id = o.id
left join public.employees e on e.id = o.assigned_technician
where o.deleted_at is null;

create view public.deleted_order_list with (security_invoker = true) as
select o.id, o.order_number, o.status, o.deleted_at, o.deletion_reason,
  coalesce(nullif(concat_ws(' ', c.first_name, c.last_name), ''), c.email, c.phone) as customer_name,
  concat_ws(' ', d.producer, d.model) as device_name
from public.service_orders o
join public.customers c on c.id = o.customer_id
left join public.devices d on d.order_id = o.id
where o.deleted_at is not null;
grant select on public.deleted_order_list to authenticated;

create or replace function private.audit_events(p_table text, p_op text, p_changed text[]) returns text[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(e.name order by e.position), '{}')
  from (values
    (1, 'service_orders', 'INSERT', null, 'order_received'),
    (2, 'service_orders', 'UPDATE', array['status'], 'status_changed'),
    (3, 'service_orders', 'UPDATE', array['priority'], 'priority_changed'),
    (4, 'service_orders', 'UPDATE', array['due_date'], 'due_date_changed'),
    (5, 'service_orders', 'UPDATE', array['assigned_technician'], 'technician_changed'),
    (6, 'service_orders', 'UPDATE', array['fault_description', 'customer_id', 'received_by',
      'received_at'], 'order_data_changed'),
    (7, 'devices', 'UPDATE', null, 'device_data_changed'),
    (8, 'customers', 'UPDATE', null, 'customer_data_changed'),
    (9, 'order_assignments', 'INSERT', null, 'technician_assigned'),
    (10, 'order_assignments', 'UPDATE', array['unassigned_at'], 'technician_unassigned'),
    (11, 'diagnostics', 'INSERT', null, 'diagnosis_recorded'),
    (12, 'work_logs', 'INSERT', null, 'work_logged'),
    (13, 'quality_checks', 'INSERT', null, 'quality_checked'),
    (14, 'order_releases', 'INSERT', null, 'order_released'),
    (15, 'documents', 'INSERT', null, 'document_issued'),
    (16, 'order_note_points', 'INSERT', null, 'note_point_added'),
    (17, 'order_note_points', 'UPDATE', array['withdrawn_at'], 'note_point_withdrawn'),
    (18, 'order_customer_messages', 'INSERT', null, 'customer_message_added'),
    (19, 'order_customer_messages', 'UPDATE', array['published_at'], 'customer_message_published'),
    (20, 'order_customer_messages', 'UPDATE', array['withdrawn_at'], 'customer_message_withdrawn'),
    (21, 'templates', 'INSERT', null, 'template_created'),
    (22, 'templates', 'UPDATE', array['name', 'body', 'category_id', 'visibility'], 'template_changed'),
    (23, 'templates', 'UPDATE', array['is_active'], 'template_active_changed'),
    (24, 'service_orders', 'UPDATE', array['deleted_at'], 'order_deleted'),
    (25, 'service_orders', 'UPDATE', array['restored_at'], 'order_restored')
  ) as e (position, entity, op, columns, name)
  where e.entity = p_table and e.op = p_op
    and (p_op <> 'UPDATE' or cardinality(p_changed) > 0)
    and (e.columns is null or e.columns && p_changed)
    and not (e.name = 'order_deleted' and 'restored_at' = any (p_changed))
$$;



-- Usunięcie i przywrócenie: tylko admin.
create function public.delete_order(p_order_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_deleted timestamptz;
  v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  if char_length(v_reason) not between 1 and 500 then
    raise exception using errcode = 'SD002', message = 'Podaj powód usunięcia (do 500 znaków).';
  end if;
  select o.deleted_at into v_deleted from public.service_orders o where o.id = p_order_id for update;
  if not found or v_deleted is not null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia albo jest już usunięte.';
  end if;
  if exists (select 1 from public.work_timers t
    where t.order_id = p_order_id and t.closed_at is null and t.running_since is not null) then
    raise exception using errcode = 'SD005', message = 'Najpierw zakończ pomiar czasu.';
  end if;
  update public.service_orders set deleted_at = v_now, deleted_by = auth.uid(), deletion_reason = v_reason
  where id = p_order_id;
  insert into public.order_deletions (order_id, deleted_at, deleted_by, reason)
  values (p_order_id, v_now, auth.uid(), v_reason);
end $$;
grant execute on function public.delete_order(uuid, text) to authenticated;

create function public.restore_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_deleted timestamptz;
  v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.deleted_at into v_deleted from public.service_orders o where o.id = p_order_id for update;
  if not found or v_deleted is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego usuniętego zlecenia.';
  end if;
  update public.service_orders set deleted_at = null, deleted_by = null, deletion_reason = null,
    restored_at = v_now where id = p_order_id;
  update public.order_deletions set restored_at = v_now, restored_by = auth.uid()
  where order_id = p_order_id and restored_at is null;
end $$;
grant execute on function public.restore_order(uuid) to authenticated;

-- Termin i priorytet: pracownik i admin, dopóki zlecenie nie jest zamknięte.
create function public.update_order_details(
  p_order_id uuid, p_priority public.order_priority, p_due_date date
) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_status public.order_status;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  if p_priority is null then
    raise exception using errcode = 'SD002', message = 'Wybierz priorytet.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if not found or v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego otwartego zlecenia.';
  end if;
  update public.service_orders set priority = p_priority, due_date = p_due_date where id = p_order_id;
end $$;
grant execute on function public.update_order_details(uuid, public.order_priority, date) to authenticated;

-- Dane urządzenia (bez typu): pracownik i admin. Pola spoza listy ignorowane, wartości sprawdza tabela.
create function public.update_device(p_order_id uuid, p_device jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare v public.devices;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  if p_device is null or jsonb_typeof(p_device) <> 'object' then
    raise exception using errcode = 'SD002', message = 'Brak danych urządzenia.';
  end if;
  v := jsonb_populate_record(null::public.devices, p_device);
  if v.data_policy is null then
    raise exception using errcode = 'SD002', message = 'Wybierz, co z danymi.';
  end if;
  update public.devices set producer = v.producer, model = v.model, serial_number = v.serial_number,
    operating_system = v.operating_system, cpu = v.cpu, gpu = v.gpu, motherboard = v.motherboard,
    ram = v.ram, psu = v.psu, disk = v.disk, visual_condition = v.visual_condition,
    powers_on = v.powers_on, has_access_lock = v.has_access_lock,
    access_data_provided = v.access_data_provided, data_policy = v.data_policy, notes = v.notes,
    damage = coalesce(v.damage, '{}'), damage_other = v.damage_other,
    accessories = coalesce(v.accessories, '{}'), accessories_other = v.accessories_other
  where order_id = p_order_id;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego urządzenia.';
  end if;
end $$;
grant execute on function public.update_device(uuid, jsonb) to authenticated;

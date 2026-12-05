-- ServiceDesk 2.0, P0.4: 13 tabel pierwotnych, RLS, niezmiennosc historii, audyt.

-- Domyslnie nic nowego nie jest dostepne dla anon i authenticated.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- Schemat poza Data API na funkcje pomocnicze i wyzwalacze.
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.is_admin() returns boolean
language sql stable set search_path = ''
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;
grant execute on function private.is_admin() to authenticated;

create type public.order_status as enum (
  'received', 'waiting_diagnostics', 'diagnostics', 'waiting_customer', 'waiting_parts',
  'in_progress', 'quality_check', 'ready_for_pickup', 'completed', 'cancelled', 'uneconomical');
create type public.device_type as enum ('laptop', 'desktop', 'gpu', 'smartphone');
create type public.data_policy as enum ('preserve', 'erase_allowed', 'not_applicable');
create type public.diagnostic_result as enum (
  'repairable', 'not_repairable', 'no_fault_found', 'data_recovery_required',
  'further_diagnostics_required');
create type public.work_activity as enum (
  'diagnostics', 'repair', 'part_replacement', 'testing', 'os_installation', 'configuration',
  'data_recovery', 'other');
create type public.document_type as enum ('intake', 'release');

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  first_name text,
  last_name text not null check (btrim(last_name) <> ''),
  phone text not null check (btrim(phone) <> ''),
  -- Nieunikalny: jeden numer moze nalezec do kilku osob.
  phone_normalized text not null check (phone_normalized ~ '^[0-9]{3,15}$'),
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> ''),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.service_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique
    check (order_number ~ '^serwis234628/[0-9]{4}/(0[1-9]|1[0-2])/[0-9]{5,}$'),
  idempotency_key uuid not null unique,
  request_hash text not null,
  customer_id uuid not null references public.customers on delete restrict,
  status public.order_status not null default 'received',
  received_by uuid not null references public.employees on delete restrict,
  assigned_technician uuid references public.employees on delete restrict,
  actor_id uuid not null references auth.users on delete restrict,
  fault_description text not null check (btrim(fault_description) <> ''),
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Celowo brak jakiegokolwiek pola na haslo, PIN lub kod blokady.
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.service_orders on delete restrict,
  type public.device_type not null,
  producer text,
  model text,
  serial_number text,
  operating_system text,
  cpu text,
  gpu text,
  motherboard text,
  ram text,
  psu text,
  disk text,
  visual_condition text,
  powers_on boolean,
  has_access_lock boolean,
  access_data_provided boolean,
  data_policy public.data_policy not null,
  notes text,
  created_at timestamptz not null default now()
);

create table public.service_catalog (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.order_services (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  service_id uuid not null references public.service_catalog on delete restrict,
  description text not null check (btrim(description) <> ''),
  created_at timestamptz not null default now(),
  unique (order_id, service_id)
);

create table public.monthly_counters (
  year integer not null check (year between 2000 and 9999),
  month integer not null check (month between 1 and 12),
  last_value integer not null check (last_value > 0),
  primary key (year, month)
);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.service_orders on delete restrict,
  from_status public.order_status,
  to_status public.order_status not null,
  reason text,
  actor_id uuid not null references auth.users on delete restrict,
  created_at timestamptz not null default now(),
  check (to_status <> 'cancelled' or btrim(coalesce(reason, '')) <> '')
);

create table public.order_assignments (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.service_orders on delete restrict,
  employee_id uuid not null references public.employees on delete restrict,
  actor_id uuid not null references auth.users on delete restrict,
  assigned_at timestamptz not null default now(),
  unassigned_at timestamptz,
  check (unassigned_at is null or unassigned_at >= assigned_at)
);
create unique index order_assignments_one_active
  on public.order_assignments (order_id) where unassigned_at is null;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.diagnostics (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  employee_id uuid not null references public.employees on delete restrict,
  symptoms text not null,
  tests_performed text not null,
  findings text not null,
  recommendations text not null,
  result public.diagnostic_result not null,
  corrects_id uuid references public.diagnostics on delete restrict,
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  created_at timestamptz not null default now()
);

create table public.work_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  employee_id uuid not null references public.employees on delete restrict,
  activity public.work_activity not null,
  description text not null check (btrim(description) <> ''),
  minutes integer check (minutes > 0),
  corrects_id uuid references public.work_logs on delete restrict,
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  type public.document_type not null,
  version integer not null check (version > 0),
  snapshot jsonb not null,
  storage_path text,
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  created_at timestamptz not null default now(),
  unique (order_id, type, version)
);

create index customers_phone on public.customers (phone_normalized);
create index customers_last_name on public.customers (lower(last_name));
create index service_orders_customer on public.service_orders (customer_id);
create index service_orders_status on public.service_orders (status);
create index service_orders_technician on public.service_orders (assigned_technician);
create index service_orders_received_at on public.service_orders (received_at desc);
create index devices_serial on public.devices (lower(serial_number));
create index devices_model on public.devices (lower(model));
create index order_status_history_order on public.order_status_history (order_id);
create index order_assignments_order on public.order_assignments (order_id);
create index audit_logs_entity on public.audit_logs (entity_type, entity_id);
create index diagnostics_order on public.diagnostics (order_id);
create index work_logs_order on public.work_logs (order_id);

-- Niezmiennosc ----------------------------------------------------------------

create function private.reject_change() returns trigger
language plpgsql set search_path = ''
as $$ begin
  raise exception 'Tabela %: wpisow nie mozna zmieniac ani usuwac (%).', tg_table_name, tg_op;
end $$;

do $$
declare t text;
begin
  foreach t in array array['order_status_history','audit_logs','diagnostics','work_logs','documents'] loop
    execute format('create trigger append_only before update or delete on public.%I
      for each row execute function private.reject_change()', t);
    execute format('create trigger append_only_truncate before truncate on public.%I
      for each statement execute function private.reject_change()', t);
  end loop;
end $$;

create function private.guard_assignment() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.unassigned_at is null and new.unassigned_at is not null
     and (to_jsonb(new) - 'unassigned_at') = (to_jsonb(old) - 'unassigned_at') then
    return new;
  end if;
  raise exception 'Przypisanie mozna tylko raz zamknac.';
end $$;
create trigger guard_assignment before update or delete on public.order_assignments
  for each row execute function private.guard_assignment();

create function private.guard_order() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if (new.id, new.order_number, new.idempotency_key, new.request_hash, new.actor_id, new.created_at)
     is distinct from
     (old.id, old.order_number, old.idempotency_key, old.request_hash, old.actor_id, old.created_at) then
    raise exception 'Numer i dane utworzenia zlecenia sa niezmienne.';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard_order before update on public.service_orders
  for each row execute function private.guard_order();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;
create trigger touch_updated_at before update on public.customers
  for each row execute function private.touch_updated_at();

-- Audyt: kto, co, ktory rekord i nazwy zmienionych kolumn. Nigdy wartosci.
create function private.write_audit() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  new_row jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  old_row jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  changed jsonb := '[]';
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(n.key order by n.key), '[]') into changed
    from jsonb_each(new_row) n where n.value is distinct from old_row -> n.key;
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(new_row, old_row) ->> 'id',
          jsonb_build_object('columns', changed));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['customers','employees','service_catalog','service_orders','devices',
    'order_services','order_assignments','order_status_history','diagnostics','work_logs','documents'] loop
    execute format('create trigger write_audit after insert or update or delete on public.%I
      for each row execute function private.write_audit()', t);
  end loop;
end $$;

-- Dostep ----------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['customers','employees','service_orders','devices','service_catalog',
    'order_services','monthly_counters','order_status_history','order_assignments','audit_logs',
    'diagnostics','work_logs','documents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy admin_select on public.%I for select to authenticated
      using ((select private.is_admin()))', t);
  end loop;

  -- Bezposredni zapis tylko w kartotekach. Reszta dojdzie jako funkcje w swoich etapach.
  foreach t in array array['customers','employees','service_catalog'] loop
    execute format('grant insert, update on public.%I to authenticated', t);
    execute format('create policy admin_insert on public.%I for insert to authenticated
      with check ((select private.is_admin()))', t);
    execute format('create policy admin_update on public.%I for update to authenticated
      using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
end $$;

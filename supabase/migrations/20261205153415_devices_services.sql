-- ServiceDesk 2.0, P0.6: checklista i akcesoria (D14), usługi, lista części (D19).

alter table public.devices
  add column damage text[] not null default '{}',
  add column damage_other text,
  add column accessories text[] not null default '{}',
  add column accessories_other text,
  add constraint devices_damage_allowed check (damage <@ case type
    when 'laptop' then array['scratches','cracked_case','damaged_screen','damaged_hinges','missing_keys','liquid']
    when 'desktop' then array['scratches','dented_case','cracked_glass','damaged_ports','liquid']
    when 'gpu' then array['damaged_fan','bent_bracket','damaged_connector','overheating','missing_seal']
    when 'smartphone' then array['cracked_screen','cracked_back','scratches','bent_case','liquid']
  end),
  add constraint devices_accessories_allowed check (accessories <@ case type
    when 'laptop' then array['charger','bag','mouse']
    when 'desktop' then array['power_cable','keyboard','mouse']
    when 'gpu' then array['box','power_adapter']
    when 'smartphone' then array['charger','cable','case']
  end);

-- Dane właściwe aplikacji, nie testowe.
insert into public.service_catalog (code, name) values
  ('repair', 'Naprawa'),
  ('upgrade', 'Upgrade / modernizacja'),
  ('data_recovery', 'Odzyskiwanie danych'),
  ('pc_build', 'Składanie komputera')
on conflict (code) do nothing;

create function private.require_active_service() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if not exists (select 1 from public.service_catalog s where s.id = new.service_id and s.is_active) then
    raise exception 'Nieaktywnej usługi nie można dodać do zlecenia.';
  end if;
  return new;
end $$;
create trigger active_service before insert or update of service_id on public.order_services
  for each row execute function private.require_active_service();

create type public.part_category as enum (
  'cpu', 'gpu', 'motherboard', 'ram', 'psu', 'disk', 'case', 'cooling', 'other');
create type public.part_supplier as enum ('client', 'shop');

-- Osobna tabela: zlecenie składania ma wiele części z ilością i ceną.
create table public.order_parts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  position integer not null check (position > 0),
  category public.part_category not null,
  name text not null check (btrim(name) <> ''),
  quantity integer not null check (quantity between 1 and 999),
  serial_number text,
  supplied_by public.part_supplier not null,
  unit_price numeric(10, 2) check (unit_price >= 0),
  created_at timestamptz not null default now(),
  unique (order_id, position)
);

create trigger write_audit after insert or update or delete on public.order_parts
  for each row execute function private.write_audit();

alter table public.order_parts enable row level security;
revoke all on public.order_parts from anon, authenticated;
grant select on public.order_parts to authenticated;
create policy admin_select on public.order_parts for select to authenticated
  using ((select private.is_admin()));

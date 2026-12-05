-- ServiceDesk 2.0, P0.5: pracownicy startowi i decyzja D3.

create unique index employees_name_lower on public.employees (lower(btrim(name)));

-- Dane właściwe aplikacji, nie testowe.
insert into public.employees (name) values ('Wiktor'), ('Łukasz'), ('Kuba'), ('Mateusz')
on conflict do nothing;

-- D3: nieaktywnego pracownika nie można wskazać w nowym wpisie. Stare wpisy zostają.
-- Argumenty wyzwalacza to nazwy kolumn wskazujących pracownika.
create function private.require_active_employee() returns trigger
language plpgsql set search_path = ''
as $$
declare
  col text;
  chosen text;
begin
  foreach col in array tg_argv loop
    chosen := to_jsonb(new) ->> col;
    continue when chosen is null;
    if tg_op = 'UPDATE' then
      continue when chosen is not distinct from to_jsonb(old) ->> col;
    end if;
    if not exists (select 1 from public.employees e where e.id = chosen::uuid and e.is_active) then
      raise exception 'Nieaktywnego pracownika nie można wybrać w nowym wpisie.';
    end if;
  end loop;
  return new;
end $$;

create trigger active_employee before insert or update on public.service_orders
  for each row execute function private.require_active_employee('received_by', 'assigned_technician');
create trigger active_employee before insert on public.order_assignments
  for each row execute function private.require_active_employee('employee_id');
create trigger active_employee before insert on public.diagnostics
  for each row execute function private.require_active_employee('employee_id');
create trigger active_employee before insert on public.work_logs
  for each row execute function private.require_active_employee('employee_id');

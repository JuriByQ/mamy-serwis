-- ServiceDesk 2.0, P0.13: domknięcie historii, D27 i kontrola spójności.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone.

-- Przypisania miały blokadę tylko dla pojedynczych wierszy.
create trigger guard_assignment_truncate before truncate on public.order_assignments
  for each statement execute function private.reject_change();

-- D27: w zamkniętym zleceniu technika się nie zmienia.
create or replace function public.assign_technician(p_order_id uuid, p_employee_id uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_current uuid;
  v_status public.order_status;
begin
  if v_actor is null or not private.is_admin() then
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
end $$;

-- Kontrola spójności, tylko do odczytu. Dla właściciela bazy (SQL Editor):
--   select order_number, problem from private.consistency_problems;
-- Pusty wynik oznacza, że stan zleceń zgadza się z historią.
create view private.consistency_problems as
with history as (
  select h.order_id, h.from_status, h.to_status,
    lag(h.to_status) over (partition by h.order_id order by h.id) as previous,
    row_number() over (partition by h.order_id order by h.id desc) as from_end
  from public.order_status_history h
), found (order_id, problem) as (
  select o.id, 'status inny niż ostatni wpis historii'
  from public.service_orders o
  left join history h on h.order_id = o.id and h.from_end = 1
  where h.to_status is distinct from o.status
  union all
  select distinct h.order_id, 'przerwany łańcuch historii statusów'
  from history h where h.from_status is distinct from h.previous
  union all
  select o.id, 'technik inny niż aktywne przypisanie'
  from public.service_orders o
  left join public.order_assignments a on a.order_id = o.id and a.unassigned_at is null
  where a.employee_id is distinct from o.assigned_technician
  union all
  select o.id, 'zakończone bez wydania'
  from public.service_orders o
  where o.status = 'completed'
    and not exists (select 1 from public.order_releases r where r.order_id = o.id)
  union all
  select o.id, 'wydanie przy otwartym zleceniu'
  from public.service_orders o join public.order_releases r on r.order_id = o.id
  where o.status not in ('completed', 'cancelled', 'uneconomical')
  union all
  select r.order_id, 'wydanie bez dokumentu'
  from public.order_releases r
  where not exists (
    select 1 from public.documents d where d.order_id = r.order_id and d.type = 'release')
  union all
  select o.id, 'zlecenie bez urządzenia'
  from public.service_orders o
  where not exists (select 1 from public.devices d where d.order_id = o.id)
  union all
  select o.id, 'zamknięte z niezakończonym pomiarem'
  from public.service_orders o
  where o.status in ('completed', 'cancelled', 'uneconomical') and exists (
    select 1 from public.work_timers t where t.order_id = o.id and t.closed_at is null)
)
select f.order_id, o.order_number, f.problem
from found f join public.service_orders o on o.id = f.order_id;

revoke all on private.consistency_problems from public, anon, authenticated;

-- ServiceDesk 2.0, P0.9: przejścia statusów (D2, D12), lista zleceń i wyszukiwarka.
-- Błędy: 42501, SD002 niedozwolone, SD003 status zmienił się, SD004 jeszcze zablokowane.

create function public.change_order_status(
  p_order_id uuid, p_expected_from public.order_status, p_to public.order_status, p_reason text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not private.is_admin() then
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
end $$;

-- security_invoker: widok pokazuje tylko to, na co pozwala RLS pytającego.
create view public.order_list with (security_invoker = true) as
select o.id, o.order_number, o.status, o.priority, o.due_date, o.received_at,
  (o.received_at at time zone 'Europe/Warsaw')::date as received_day,
  o.assigned_technician, e.name as technician_name,
  c.id as customer_id, concat_ws(' ', c.first_name, c.last_name) as customer_name,
  c.last_name as customer_last_name, c.phone, c.phone_normalized,
  d.type as device_type, concat_ws(' ', d.producer, d.model) as device_name, d.serial_number
from public.service_orders o
join public.customers c on c.id = o.customer_id
left join public.devices d on d.order_id = o.id
left join public.employees e on e.id = o.assigned_technician;

-- strpos zamiast like: znaki % i _ w zapytaniu są zwykłymi znakami.
create function public.search_orders(p_text text, p_digits text) returns setof public.order_list
language sql stable security invoker set search_path = ''
as $$
  select * from public.order_list l
  where (p_text <> '' and (
      strpos(lower(l.order_number), lower(p_text)) > 0
      or strpos(lower(l.customer_last_name), lower(p_text)) > 0
      or strpos(lower(l.device_name), lower(p_text)) > 0
      or strpos(lower(coalesce(l.serial_number, '')), lower(p_text)) > 0))
    or (p_digits <> '' and strpos(l.phone_normalized, p_digits) > 0)
$$;

revoke all on public.order_list from anon, authenticated;
grant select on public.order_list to authenticated;
revoke execute on function public.search_orders(text, text) from public, anon;
revoke execute on function public.change_order_status(uuid, public.order_status, public.order_status, text) from public, anon;
grant execute on function public.search_orders(text, text) to authenticated;
grant execute on function public.change_order_status(uuid, public.order_status, public.order_status, text) to authenticated;

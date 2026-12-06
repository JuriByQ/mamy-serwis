-- ServiceDesk 2.0, P0.11: zapis raportów diagnostycznych.
-- D21: obowiązkowe technik i wynik. D22: tylko w otwartym zleceniu.
-- Tabela, D3, audyt i niezmienność są od wcześniejszych migracji.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone.

create function public.record_diagnostic(p_order_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_employee uuid := (p_payload ->> 'employee_id')::uuid;
  v_result public.diagnostic_result := (p_payload ->> 'result')::public.diagnostic_result;
  v_corrects uuid := (p_payload ->> 'corrects_id')::uuid;
  v_id uuid;
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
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
end $$;

revoke execute on function public.record_diagnostic(uuid, jsonb) from public, anon;
grant execute on function public.record_diagnostic(uuid, jsonb) to authenticated;

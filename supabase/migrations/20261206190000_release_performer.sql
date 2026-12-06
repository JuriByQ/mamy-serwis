-- ServiceDesk 2.0, domknięcie D34: wydanie sprzętu zapisuje się jako własny profil pracownika
-- (admin: jako dowolny). Dotąd tego pilnował tylko interfejs, który podaje pracownikowi własny profil;
-- baza przyjmowała dowolnego wydającego. Błąd: 42501.

create or replace function public.release_order(p_order_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_recipient text := btrim(coalesce(p_payload ->> 'recipient_name', ''));
  v_reason text := nullif(btrim(coalesce(p_payload ->> 'customer_reason', '')), '');
  v_returned text[];
begin
  if v_actor is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  -- D34: pracownik wydaje tylko jako własny profil, admin jako dowolny.
  perform private.require_performer((p_payload ->> 'employee_id')::uuid);
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status not in ('ready_for_pickup', 'cancelled', 'uneconomical')
     or exists (select 1 from public.order_releases r where r.order_id = p_order_id) then
    raise exception using errcode = 'SD002', message = 'Tego zlecenia nie można teraz wydać.';
  end if;
  if v_recipient = ''
     or jsonb_typeof(coalesce(p_payload -> 'returned_accessories', '[]')) <> 'array' then
    raise exception using errcode = 'SD002', message = 'Niepełne dane wydania.';
  end if;
  if char_length(coalesce(v_reason, '')) > 300 then
    raise exception using errcode = 'SD002', message = 'Powód zwrotu ma najwyżej 300 znaków.';
  end if;
  v_returned := array(
    select jsonb_array_elements_text(coalesce(p_payload -> 'returned_accessories', '[]')));
  if not v_returned <@ coalesce(
      (select d.accessories from public.devices d where d.order_id = p_order_id), '{}') then
    raise exception using errcode = 'SD002', message = 'Tego akcesorium nie przyjęto.';
  end if;

  -- Powód dla klienta ma sens tylko przy zwrocie; przy zwykłym wydaniu go nie zapisujemy.
  insert into public.order_releases (order_id, employee_id, recipient_name, returned_accessories,
    returned_other, notes, customer_reason, actor_id)
  values (p_order_id, (p_payload ->> 'employee_id')::uuid, v_recipient, v_returned,
    coalesce((p_payload ->> 'returned_other')::boolean, false),
    nullif(btrim(coalesce(p_payload ->> 'notes', '')), ''),
    case when v_status = 'ready_for_pickup' then null else v_reason end, v_actor);

  if v_status = 'ready_for_pickup' then
    update public.service_orders set status = 'completed' where id = p_order_id;
    insert into public.order_status_history (order_id, from_status, to_status, actor_id)
    values (p_order_id, v_status, 'completed', v_actor);
  end if;
  return public.issue_document(p_order_id, 'release', p_payload -> 'print');
end $$;

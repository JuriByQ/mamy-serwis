-- ServiceDesk 2.0, E1b (uzupełnienie): rejestracja kont i zatwierdzanie przez admina.
-- Konto założone samodzielnie nie ma roli i nie widzi niczego (RLS). Rolę nadaje wyłącznie ta funkcja,
-- tylko `employee`, tylko dla konta z potwierdzonym adresem. Rolę admina nadaje właściciel poza aplikacją.
-- Błędy: 42501 brak uprawnień, SD002 niedozwolone, 23505 konto już powiązane z innym profilem.

-- Lista kont do wyboru w Ustawieniach (tylko admin).
create function public.list_accounts()
returns table (user_id uuid, email text, role text, confirmed boolean, employee_id uuid)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  return query
    select u.id, u.email::text, nullif(u.raw_app_meta_data ->> 'role', ''),
      u.email_confirmed_at is not null, e.id
    from auth.users u left join public.employees e on e.user_id = u.id
    order by u.created_at, u.id;
end $$;
grant execute on function public.list_accounts() to authenticated;

-- Zatwierdza konto: wiąże z profilem pracownika i, gdy konto nie ma roli, nadaje rolę `employee`.
-- Zmiana roli działa od następnego logowania (rola jest w tokenie).
create function public.assign_employee_account(p_employee_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_role text;
  v_confirmed boolean;
  v_current uuid;
  v_active boolean;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select e.user_id, e.is_active into v_current, v_active
  from public.employees e where e.id = p_employee_id for update;
  if not found or not v_active then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego aktywnego pracownika.';
  end if;
  if v_current is not null then
    raise exception using errcode = 'SD002', message = 'Najpierw odłącz obecne konto tego pracownika.';
  end if;
  select nullif(u.raw_app_meta_data ->> 'role', ''), u.email_confirmed_at is not null
  into v_role, v_confirmed from auth.users u where u.id = p_user_id for update;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego konta.';
  end if;
  if not v_confirmed then
    raise exception using errcode = 'SD002', message = 'Adres e-mail tego konta nie jest potwierdzony.';
  end if;
  if v_role is not null and v_role not in ('admin', 'employee') then
    raise exception using errcode = 'SD002', message = 'Konto ma inną rolę; nie zmieniamy jej z aplikacji.';
  end if;
  update public.employees set user_id = p_user_id where id = p_employee_id;
  if v_role is null then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"employee"}'::jsonb
    where id = p_user_id;
  end if;
  -- Adres e-mail nie trafia do niezmiennego audytu.
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details, events)
  values (auth.uid(), 'link_account', 'employees', p_employee_id::text,
    jsonb_build_object('role_assigned', v_role is null), array['account_linked']);
end $$;
grant execute on function public.assign_employee_account(uuid, uuid) to authenticated;

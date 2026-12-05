-- ServiceDesk 2.0, D25: stoper kroków serwisu.
-- Osobna tabela, bo wpisy dziennika są niezmienne, a trwający pomiar musi się zmieniać.
-- Czas liczy baza. Zakończenie tworzy zwykły wpis w dzienniku.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone, SD005 otwarty pomiar.

create table public.work_timers (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders on delete restrict,
  employee_id uuid not null references public.employees on delete restrict,
  activity public.work_activity not null,
  elapsed_seconds integer not null default 0 check (elapsed_seconds >= 0),
  running_since timestamptz,
  -- Zamknięty bez wpisu oznacza pomiar odrzucony.
  closed_at timestamptz,
  work_log_id uuid unique references public.work_logs on delete restrict,
  actor_id uuid not null default auth.uid() references auth.users on delete restrict,
  created_at timestamptz not null default clock_timestamp(),
  constraint work_timers_closed check (closed_at is null or running_since is null),
  constraint work_timers_log check (work_log_id is null or closed_at is not null)
);
create index work_timers_order on public.work_timers (order_id);
create unique index work_timers_open on public.work_timers (order_id, activity) where closed_at is null;

create function private.guard_timer() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.closed_at is null
     and (new.id, new.order_id, new.employee_id, new.activity, new.actor_id, new.created_at)
       is not distinct from
         (old.id, old.order_id, old.employee_id, old.activity, old.actor_id, old.created_at) then
    return new;
  end if;
  raise exception 'Zakończonego pomiaru nie można zmieniać ani usuwać.';
end $$;
create trigger guard_timer before update or delete on public.work_timers
  for each row execute function private.guard_timer();
create trigger guard_timer_truncate before truncate on public.work_timers
  for each statement execute function private.reject_change();
create trigger write_audit after insert or update or delete on public.work_timers
  for each row execute function private.write_audit();
create trigger active_employee before insert on public.work_timers
  for each row execute function private.require_active_employee('employee_id');

alter table public.work_timers enable row level security;
revoke all on public.work_timers from anon, authenticated;
grant select on public.work_timers to authenticated;
create policy admin_select on public.work_timers for select to authenticated
  using ((select private.is_admin()));

-- Sprawdza rolę, blokuje zlecenie (zawsze przed pomiarem) i wymaga, żeby było otwarte.
create function private.open_order_for_timer(p_order_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_status public.order_status;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje pomiarów.';
  end if;
end $$;

create function private.lock_timer(p_timer_id uuid) returns public.work_timers
language plpgsql security definer set search_path = ''
as $$
declare v_timer public.work_timers;
begin
  -- Przy nieznanym identyfikatorze i tak najpierw sprawdzana jest rola.
  perform private.open_order_for_timer(
    (select t.order_id from public.work_timers t where t.id = p_timer_id));
  select * into v_timer from public.work_timers t where t.id = p_timer_id for update;
  if v_timer.closed_at is not null then
    raise exception using errcode = 'SD002', message = 'Pomiar jest już zakończony.';
  end if;
  return v_timer;
end $$;

-- Play: nowy pomiar albo wznowienie. Ponowne kliknięcie nic nie zmienia.
create function public.start_timer(
  p_order_id uuid, p_activity public.work_activity, p_employee_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform private.open_order_for_timer(p_order_id);
  if p_activity is null then
    raise exception using errcode = 'SD002', message = 'Wybierz krok.';
  end if;
  update public.work_timers t set running_since = coalesce(t.running_since, clock_timestamp())
  where t.order_id = p_order_id and t.activity = p_activity and t.closed_at is null
  returning t.id into v_id;
  if v_id is null then
    if p_employee_id is null then
      raise exception using errcode = 'SD002', message = 'Wybierz technika.';
    end if;
    insert into public.work_timers (order_id, employee_id, activity, running_since)
    values (p_order_id, p_employee_id, p_activity, clock_timestamp())
    returning id into v_id;
  end if;
  return v_id;
end $$;

create function public.pause_timer(p_timer_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_timer(p_timer_id);
  update public.work_timers set
    elapsed_seconds = elapsed_seconds + round(extract(epoch from clock_timestamp() - running_since)),
    running_since = null
  where id = p_timer_id and running_since is not null;
end $$;

-- Wpis w dzienniku ze zmierzonym albo poprawionym czasem. Zmierzone sekundy zostają w pomiarze.
create function public.finish_timer(p_timer_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_timer public.work_timers;
  v_seconds integer;
  v_log uuid;
begin
  v_timer := private.lock_timer(p_timer_id);
  perform public.pause_timer(p_timer_id);
  select t.elapsed_seconds into v_seconds from public.work_timers t where t.id = p_timer_id;
  v_log := public.record_work_log(v_timer.order_id, jsonb_build_object(
    'employee_id', p_payload ->> 'employee_id',
    'activity', v_timer.activity,
    'description', p_payload ->> 'description',
    'minutes', coalesce((p_payload ->> 'minutes')::integer,
      greatest(1, round(v_seconds / 60.0)::integer))));
  update public.work_timers set closed_at = clock_timestamp(), work_log_id = v_log
  where id = p_timer_id;
  return v_log;
end $$;

-- Przypadkowe włączenie: pomiar zostaje w bazie, bez wpisu w dzienniku.
create function public.discard_timer(p_timer_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_timer(p_timer_id);
  perform public.pause_timer(p_timer_id);
  update public.work_timers set closed_at = clock_timestamp() where id = p_timer_id;
end $$;

-- Czas nie może przepaść: zlecenia z otwartym pomiarem nie da się zamknąć żadną drogą.
create function private.require_finished_timers() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  if new.status in ('completed', 'cancelled', 'uneconomical') and new.status <> old.status
     and exists (select 1 from public.work_timers t where t.order_id = new.id and t.closed_at is null) then
    raise exception using errcode = 'SD005', message = 'Najpierw zakończ pomiar.';
  end if;
  return new;
end $$;
create trigger finished_timers before update of status on public.service_orders
  for each row execute function private.require_finished_timers();

revoke execute on function private.guard_timer() from public, anon, authenticated;
revoke execute on function private.open_order_for_timer(uuid) from public, anon, authenticated;
revoke execute on function private.lock_timer(uuid) from public, anon, authenticated;
revoke execute on function private.require_finished_timers() from public, anon, authenticated;
revoke execute on function public.start_timer(uuid, public.work_activity, uuid) from public, anon;
revoke execute on function public.pause_timer(uuid) from public, anon;
revoke execute on function public.finish_timer(uuid, jsonb) from public, anon;
revoke execute on function public.discard_timer(uuid) from public, anon;
grant execute on function public.start_timer(uuid, public.work_activity, uuid) to authenticated;
grant execute on function public.pause_timer(uuid) to authenticated;
grant execute on function public.finish_timer(uuid, jsonb) to authenticated;
grant execute on function public.discard_timer(uuid) to authenticated;

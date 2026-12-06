-- ServiceDesk 2.0, D17: anonimizacja danych osobowych klienta (RODO).
-- Zakres: karta klienta, historia danych klienta (D35), niezmienne migawki dokumentów i imię
-- osoby odbierającej sprzęt. Pola z wolnym tekstem (opisy, notatki, komunikaty) zostają:
-- ich treści nie da się bezpiecznie rozpoznać automatycznie.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone.

alter table public.customers add column anonymized_at timestamptz;
alter table public.documents add column anonymized_at timestamptz;
alter table public.order_releases add column anonymized_at timestamptz;

-- Wspólne znaczniki po anonimizacji.
create function private.anon_name() returns text
language sql immutable set search_path = ''
as $$ select 'Klient zanonimizowany' $$;

-- Migawka bez danych klienta i bez imienia odbierającego. Reszta zostaje bez zmian.
create function private.scrub_snapshot(p_snapshot jsonb) returns jsonb
language sql immutable set search_path = ''
as $$
  select case
    when jsonb_typeof(s.v -> 'release') = 'object'
      then jsonb_set(s.v, '{release,recipient_name}', to_jsonb('Zanonimizowano'::text))
    else s.v
  end
  from (select jsonb_set(p_snapshot, '{customer}', jsonb_build_object(
    'first_name', null, 'last_name', private.anon_name(), 'phone', null, 'email', null)) as v) s
$$;

-- Niezmienność zostaje; jedyna dozwolona zmiana to anonimizacja.
create function private.guard_document_anonymization() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.anonymized_at is null and new.anonymized_at is not null
     and new.snapshot = private.scrub_snapshot(old.snapshot)
     and (to_jsonb(new) - array['snapshot', 'anonymized_at'])
       = (to_jsonb(old) - array['snapshot', 'anonymized_at']) then
    return new;
  end if;
  raise exception 'Tabela %: wpisów nie można zmieniać ani usuwać (%).', tg_table_name, tg_op;
end $$;

create function private.guard_release_anonymization() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if tg_op = 'UPDATE' and old.anonymized_at is null and new.anonymized_at is not null
     and new.recipient_name = 'Zanonimizowano'
     and (to_jsonb(new) - array['recipient_name', 'anonymized_at'])
       = (to_jsonb(old) - array['recipient_name', 'anonymized_at']) then
    return new;
  end if;
  raise exception 'Tabela %: wpisów nie można zmieniać ani usuwać (%).', tg_table_name, tg_op;
end $$;

drop trigger append_only on public.documents;
drop trigger append_only on public.order_releases;
create trigger append_only before update or delete on public.documents
  for each row execute function private.guard_document_anonymization();
create trigger append_only before update or delete on public.order_releases
  for each row execute function private.guard_release_anonymization();

-- Zanonimizowana karta jest zamrożona: nikt nie wpisze do niej danych na nowo.
create function private.reject_anonymized_customer() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if old.anonymized_at is not null then
    raise exception using errcode = 'SD002', message = 'Karta klienta jest zanonimizowana.';
  end if;
  return new;
end $$;
create trigger reject_anonymized before update on public.customers
  for each row execute function private.reject_anonymized_customer();

-- Tylko admin. Powód obowiązkowy. Klient nie może mieć otwartych zleceń. Nie do cofnięcia.
create function public.anonymize_customer(p_customer_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  if v_reason = '' then
    raise exception using errcode = 'SD002', message = 'Podaj powód anonimizacji.';
  end if;
  perform 1 from public.customers c where c.id = p_customer_id and c.anonymized_at is null
    for update;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego klienta albo jest już zanonimizowany.';
  end if;
  if exists (select 1 from public.service_orders o
             where o.customer_id = p_customer_id and o.deleted_at is null
               and o.status not in ('completed', 'cancelled', 'uneconomical')) then
    raise exception using errcode = 'SD002', message = 'Klient ma otwarte zlecenia.';
  end if;

  update public.customers
  set first_name = null, last_name = private.anon_name(), phone = null, phone_normalized = null,
      email = null, notes = null, anonymized_at = v_now
  where id = p_customer_id;

  -- Wpis historii z tej zmiany też zawiera stare wartości, więc ukrywamy wszystkie.
  update public.customer_history
  set changes = private.redacted(changes), anonymized_at = v_now
  where customer_id = p_customer_id and anonymized_at is null;

  update public.documents d
  set snapshot = private.scrub_snapshot(d.snapshot), anonymized_at = v_now
  where d.anonymized_at is null
    and d.order_id in (select o.id from public.service_orders o where o.customer_id = p_customer_id);

  update public.order_releases r
  set recipient_name = 'Zanonimizowano', anonymized_at = v_now
  where r.anonymized_at is null
    and r.order_id in (select o.id from public.service_orders o where o.customer_id = p_customer_id);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details, events)
  values (auth.uid(), 'update', 'customers', p_customer_id::text,
          jsonb_build_object('reason', v_reason), array['customer_anonymized']);
end $$;

revoke execute on function public.anonymize_customer(uuid, text) from public, anon;
grant execute on function public.anonymize_customer(uuid, text) to authenticated;

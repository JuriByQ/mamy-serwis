-- ServiceDesk 2.0, E2b (uzupełnienie): odrzucona poprawka nie blokuje kolejnej.
-- Komunikat można poprawić, gdy nie ma żadnej niewycofanej poprawki; indeks i funkcje liczą tylko takie.

drop index public.order_customer_messages_one_correction;
create unique index order_customer_messages_one_correction
  on public.order_customer_messages (corrects_id)
  where corrects_id is not null and withdrawn_at is null;

create or replace function public.add_customer_message(
  p_order_id uuid, p_body text, p_corrects_id uuid, p_key uuid
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_status public.order_status;
  v_body text := btrim(coalesce(p_body, ''));
  v_existing public.order_customer_messages;
  v_id uuid;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  select * into v_existing from public.order_customer_messages m where m.request_key = p_key;
  if found then
    if (v_existing.order_id, v_existing.body, v_existing.corrects_id)
       is distinct from (p_order_id, v_body, p_corrects_id) then
      raise exception using errcode = 'SD002', message = 'Ten klucz został użyty z inną treścią.';
    end if;
    return v_existing.id;
  end if;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje komunikatów.';
  end if;
  if p_key is null or char_length(v_body) not between 1 and 600 then
    raise exception using errcode = 'SD002', message = 'Komunikat ma mieć od 1 do 600 znaków.';
  end if;
  if p_corrects_id is not null and not exists (
    select 1 from public.order_customer_messages m
    where m.id = p_corrects_id and m.order_id = p_order_id and m.withdrawn_at is null
      and not exists (select 1 from public.order_customer_messages c
        where c.corrects_id = m.id and c.withdrawn_at is null)) then
    raise exception using errcode = 'SD002', message = 'Tego komunikatu nie można poprawić.';
  end if;
  insert into public.order_customer_messages (order_id, body, corrects_id, request_key)
  values (p_order_id, v_body, p_corrects_id, p_key) returning id into v_id;
  return v_id;
end $$;

create or replace function public.publish_customer_message(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.order_customer_messages;
  v_status public.order_status;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select * into v_row from public.order_customer_messages m where m.id = p_id;
  if not found then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego komunikatu.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = v_row.order_id for update;
  if v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje zmian komunikatów.';
  end if;
  select * into v_row from public.order_customer_messages m where m.id = p_id for update;
  -- Komunikat z niewycofaną poprawką jest nieaktualny, ale opublikowany zostaje, dopóki poprawka nie wejdzie.
  if v_row.withdrawn_at is not null or (v_row.published_at is null and exists (
    select 1 from public.order_customer_messages c
    where c.corrects_id = v_row.id and c.withdrawn_at is null)) then
    raise exception using errcode = 'SD002', message = 'Komunikat zmienił się. Odśwież stronę.';
  end if;
  if v_row.published_at is not null then
    return;
  end if;
  update public.order_customer_messages
  set published_at = clock_timestamp(), published_by = auth.uid() where id = p_id;
  update public.order_customer_messages
  set withdrawn_at = clock_timestamp(), withdrawn_by = auth.uid()
  where id = v_row.corrects_id and published_at is not null and withdrawn_at is null;
end $$;

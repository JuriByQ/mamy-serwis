-- ServiceDesk 2.0, E3: szablony tekstów (wstawiana jest kopia, bez powiązania; wyłączanie zamiast usuwania).
-- Widoczność `public` oznacza tekst, który wolno wstawić do komunikatu dla klienta; trzeba ją wybrać świadomie.
-- Komunikaty dla klienta mają zawsze widoczność `public`, notatki wewnętrzne zawsze `internal`.
-- Zapis wyłącznie funkcjami, dla pracowników i admina. Błędy: 42501 brak uprawnień, SD002 niedozwolone, 23505 duplikat nazwy.

create type public.visibility as enum ('internal', 'public');

create table public.template_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  position integer not null
);
insert into public.template_categories (code, name, position) values
  ('service_actions', 'Czynności serwisowe', 1),
  ('diagnostics', 'Diagnostyka', 2),
  ('customer_messages', 'Komunikaty dla klienta', 3),
  ('internal_notes', 'Notatki wewnętrzne', 4),
  ('recommendations', 'Zalecenia', 5);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  body text not null check (body = btrim(body) and char_length(body) between 1 and 1000),
  category_id uuid not null references public.template_categories on delete restrict,
  visibility public.visibility not null default 'internal',
  is_active boolean not null default true,
  created_by uuid references auth.users on delete restrict default auth.uid(),
  created_at timestamptz not null default clock_timestamp(),
  updated_by uuid references auth.users on delete restrict,
  updated_at timestamptz not null default clock_timestamp()
);
create unique index templates_name on public.templates (category_id, lower(name));

-- Widoczność musi pasować do kategorii; baza pilnuje tego także przy bezpośrednim zapisie.
create function private.guard_template() returns trigger
language plpgsql set search_path = ''
as $$
declare v_code text;
begin
  select c.code into v_code from public.template_categories c where c.id = new.category_id;
  if v_code = 'customer_messages' and new.visibility <> 'public' then
    raise exception using errcode = 'SD002',
      message = 'Komunikat dla klienta musi mieć widoczność „dla klienta”.';
  end if;
  if v_code = 'internal_notes' and new.visibility <> 'internal' then
    raise exception using errcode = 'SD002', message = 'Notatka wewnętrzna nie może być dla klienta.';
  end if;
  return new;
end $$;
create trigger guard_template before insert or update on public.templates
  for each row execute function private.guard_template();
create trigger write_audit after insert or update or delete on public.templates
  for each row execute function private.write_audit();
create trigger no_delete before delete on public.templates
  for each row execute function private.reject_change();
create trigger no_truncate before truncate on public.templates
  for each statement execute function private.reject_change();

alter table public.template_categories enable row level security;
alter table public.templates enable row level security;
revoke all on public.template_categories, public.templates from anon, authenticated;
grant select on public.template_categories, public.templates to authenticated;
create policy staff_select on public.template_categories for select to authenticated
  using ((select private.is_staff()));
create policy staff_select on public.templates for select to authenticated
  using ((select private.is_staff()));

create or replace function private.audit_events(p_table text, p_op text, p_changed text[]) returns text[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(e.name order by e.position), '{}')
  from (values
    (1, 'service_orders', 'INSERT', null, 'order_received'),
    (2, 'service_orders', 'UPDATE', array['status'], 'status_changed'),
    (3, 'service_orders', 'UPDATE', array['priority'], 'priority_changed'),
    (4, 'service_orders', 'UPDATE', array['due_date'], 'due_date_changed'),
    (5, 'service_orders', 'UPDATE', array['assigned_technician'], 'technician_changed'),
    (6, 'service_orders', 'UPDATE', array['fault_description', 'customer_id', 'received_by',
      'received_at'], 'order_data_changed'),
    (7, 'devices', 'UPDATE', null, 'device_data_changed'),
    (8, 'customers', 'UPDATE', null, 'customer_data_changed'),
    (9, 'order_assignments', 'INSERT', null, 'technician_assigned'),
    (10, 'order_assignments', 'UPDATE', array['unassigned_at'], 'technician_unassigned'),
    (11, 'diagnostics', 'INSERT', null, 'diagnosis_recorded'),
    (12, 'work_logs', 'INSERT', null, 'work_logged'),
    (13, 'quality_checks', 'INSERT', null, 'quality_checked'),
    (14, 'order_releases', 'INSERT', null, 'order_released'),
    (15, 'documents', 'INSERT', null, 'document_issued'),
    (16, 'order_note_points', 'INSERT', null, 'note_point_added'),
    (17, 'order_note_points', 'UPDATE', array['withdrawn_at'], 'note_point_withdrawn'),
    (18, 'order_customer_messages', 'INSERT', null, 'customer_message_added'),
    (19, 'order_customer_messages', 'UPDATE', array['published_at'], 'customer_message_published'),
    (20, 'order_customer_messages', 'UPDATE', array['withdrawn_at'], 'customer_message_withdrawn'),
    (21, 'templates', 'INSERT', null, 'template_created'),
    (22, 'templates', 'UPDATE', array['name', 'body', 'category_id', 'visibility'], 'template_changed'),
    (23, 'templates', 'UPDATE', array['is_active'], 'template_active_changed')
  ) as e (position, entity, op, columns, name)
  where e.entity = p_table and e.op = p_op
    and (p_op <> 'UPDATE' or cardinality(p_changed) > 0)
    and (e.columns is null or e.columns && p_changed)
$$;


-- Zapis szablonu: p_id null tworzy nowy. Nazwa unikalna w kategorii (23505).
create function public.save_template(
  p_id uuid, p_name text, p_body text, p_category text, p_visibility public.visibility
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_category uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select c.id into v_category from public.template_categories c where c.code = p_category;
  if v_category is null or p_visibility is null then
    raise exception using errcode = 'SD002', message = 'Wybierz kategorię i widoczność.';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception using errcode = 'SD002', message = 'Nazwa ma mieć od 1 do 80 znaków.';
  end if;
  if char_length(v_body) not between 1 and 1000 then
    raise exception using errcode = 'SD002', message = 'Treść ma mieć od 1 do 1000 znaków.';
  end if;
  if p_id is null then
    insert into public.templates (name, body, category_id, visibility)
    values (v_name, v_body, v_category, p_visibility) returning id into v_id;
  else
    update public.templates set name = v_name, body = v_body, category_id = v_category,
      visibility = p_visibility, updated_by = auth.uid(), updated_at = clock_timestamp()
    where id = p_id returning id into v_id;
    if v_id is null then
      raise exception using errcode = 'SD002', message = 'Nie ma takiego szablonu.';
    end if;
  end if;
  return v_id;
end $$;
grant execute on function public.save_template(uuid, text, text, text, public.visibility) to authenticated;

-- Wyłączony szablon znika z wybieraka, ale zostaje na liście w Ustawieniach.
create function public.set_template_active(p_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  update public.templates set is_active = coalesce(p_active, true), updated_by = auth.uid(),
    updated_at = clock_timestamp()
  where id = p_id and is_active is distinct from coalesce(p_active, true);
  if not found and not exists (select 1 from public.templates where id = p_id) then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego szablonu.';
  end if;
end $$;
grant execute on function public.set_template_active(uuid, boolean) to authenticated;

-- Zawartość początkowa (do edycji w Ustawieniach).
insert into public.templates (name, body, category_id, visibility, created_by)
select v.name, v.body, c.id, v.visibility::public.visibility, null
from (values
  ('service_actions', 'Czyszczenie układu chłodzenia z wymianą pasty', 'Wyczyszczono układ chłodzenia i wymieniono pastę termoprzewodzącą.', 'internal'),
  ('service_actions', 'Wymiana SSD', 'Wymieniono dysk SSD i sprawdzono jego rozpoznawanie w systemie.', 'internal'),
  ('service_actions', 'Wymiana RAM', 'Wymieniono pamięć RAM i sprawdzono jej pojemność oraz poprawną pracę.', 'internal'),
  ('service_actions', 'Instalacja systemu', 'Zainstalowano system operacyjny i wykonano podstawową konfigurację.', 'internal'),
  ('service_actions', 'Aktualizacja sterowników', 'Zaktualizowano sterowniki urządzenia.', 'internal'),
  ('service_actions', 'Testy stabilności', 'Wykonano testy stabilności pod obciążeniem, bez zastrzeżeń.', 'internal'),
  ('service_actions', 'Diagnostyka zasilania', 'Sprawdzono zasilanie: zasilacz, napięcia i gniazdo zasilania.', 'internal'),
  ('diagnostics', 'Dysk', 'Błędy odczytu i zapisu wskazują na uszkodzenie dysku; zalecana wymiana.', 'internal'),
  ('diagnostics', 'Pamięć RAM', 'Testy pamięci wykazały błędy; zalecana wymiana modułu RAM.', 'internal'),
  ('diagnostics', 'Chłodzenie', 'Urządzenie przegrzewa się; konieczne czyszczenie układu chłodzenia i wymiana pasty.', 'internal'),
  ('diagnostics', 'Zasilanie', 'Usterka zasilania; wymaga sprawdzenia zasilacza i obwodów zasilających.', 'internal'),
  ('diagnostics', 'Płyta główna', 'Podejrzenie uszkodzenia płyty głównej; naprawa wymaga dalszej diagnostyki.', 'internal'),
  ('diagnostics', 'Brak usterki', 'Nie stwierdzono usterki; urządzenie działa poprawnie w testach.', 'internal'),
  ('customer_messages', 'Gotowe do odbioru', 'Urządzenie jest gotowe do odbioru.', 'public'),
  ('customer_messages', 'Diagnostyka zakończona', 'Diagnostyka urządzenia została zakończona.', 'public'),
  ('customer_messages', 'Oczekiwanie na decyzję', 'Oczekujemy na Państwa decyzję w sprawie dalszych kroków.', 'public'),
  ('customer_messages', 'Oczekiwanie na części', 'Oczekujemy na dostawę części do naprawy.', 'public'),
  ('customer_messages', 'Naprawa zakończona pomyślnie', 'Naprawa została zakończona pomyślnie.', 'public'),
  ('customer_messages', 'Naprawa nieopłacalna', 'Naprawa jest nieopłacalna; skontaktujemy się w sprawie dalszych kroków.', 'public')
) as v (category, name, body, visibility)
join public.template_categories c on c.code = v.category;

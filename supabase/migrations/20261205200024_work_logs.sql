-- ServiceDesk 2.0, P0.12: dziennik pracy i wybór treści wydruku wydania.
-- D23: pracownik, rodzaj i notatka; czas opcjonalny; tylko w otwartym zleceniu.
-- D24: przy wydaniu wybiera się kroki, ich notatki i czas oraz ustalenia i rekomendacje.
-- Tabela, D3, audyt i niezmienność są od wcześniejszych migracji.
-- Błędy funkcji: 42501 brak uprawnień, SD002 niedozwolone.

create function public.record_work_log(p_order_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_employee uuid := (p_payload ->> 'employee_id')::uuid;
  v_activity public.work_activity := (p_payload ->> 'activity')::public.work_activity;
  v_description text := btrim(coalesce(p_payload ->> 'description', ''));
  v_minutes integer := (p_payload ->> 'minutes')::integer;
  v_corrects uuid := (p_payload ->> 'corrects_id')::uuid;
  v_id uuid;
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  -- Blokada zlecenia porządkuje wpisy i chroni przed zamknięciem w trakcie zapisu.
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status in ('completed', 'cancelled', 'uneconomical') then
    raise exception using errcode = 'SD002', message = 'Zlecenie nie przyjmuje wpisów.';
  end if;
  if v_employee is null or v_activity is null or v_description = '' or v_minutes <= 0 then
    raise exception using errcode = 'SD002', message = 'Niepełny wpis.';
  end if;
  -- Poprawia się tylko aktualną wersję wpisu, więc łańcuch korekt się nie rozgałęzia.
  if v_corrects is not null and not exists (
    select 1 from public.work_logs w
    where w.id = v_corrects and w.order_id = p_order_id
      and not exists (select 1 from public.work_logs c where c.corrects_id = w.id)) then
    raise exception using errcode = 'SD002', message = 'Tego wpisu nie można poprawić.';
  end if;

  insert into public.work_logs (order_id, employee_id, activity, description, minutes,
    corrects_id, actor_id, created_at)
  values (p_order_id, v_employee, v_activity, v_description, v_minutes, v_corrects, v_actor,
    clock_timestamp())
  returning id into v_id;
  return v_id;
end $$;

-- Wybrane treści wydruku wydania. Do kopii trafia tylko to, co zaznaczono.
create function private.print_selection(p_order_id uuid, p_print jsonb) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_steps jsonb := coalesce(p_print -> 'steps', '[]');
  v_diagnostic jsonb := p_print -> 'diagnostic';
  v_work jsonb;
  v_diagnosis jsonb := '{}';
begin
  if jsonb_typeof(coalesce(p_print, '{}')) <> 'object' or jsonb_typeof(v_steps) <> 'array' then
    raise exception using errcode = 'SD002', message = 'Błędny wybór treści wydruku.';
  end if;

  -- Kolejność prac: data pierwszej wersji wpisu, nie ostatniej korekty.
  with recursive chain as (
    select w.id, w.created_at as started from public.work_logs w
    where w.order_id = p_order_id and w.corrects_id is null
    union all
    select w.id, c.started from public.work_logs w join chain c on w.corrects_id = c.id
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'activity', w.activity,
      'description', case when (s.value ->> 'note')::boolean then w.description end,
      'minutes', case when (s.value ->> 'time')::boolean then w.minutes end))
    order by c.started, w.id), '[]')
  into v_work
  from jsonb_array_elements(v_steps) s
  join public.work_logs w on w.id = (s.value ->> 'id')::uuid
  join chain c on c.id = w.id
  where not exists (select 1 from public.work_logs n where n.corrects_id = w.id);

  if jsonb_array_length(v_work) <> jsonb_array_length(v_steps)
     or (select count(distinct s.value ->> 'id') from jsonb_array_elements(v_steps) s)
        <> jsonb_array_length(v_steps) then
    raise exception using errcode = 'SD002', message = 'Wpisy dziennika zmieniły się.';
  end if;

  if jsonb_typeof(v_diagnostic) = 'object' then
    select jsonb_strip_nulls(jsonb_build_object(
      'findings', case when (v_diagnostic ->> 'findings')::boolean then nullif(d.findings, '') end,
      'recommendations',
        case when (v_diagnostic ->> 'recommendations')::boolean then nullif(d.recommendations, '') end))
    into v_diagnosis
    from public.diagnostics d
    where d.id = (v_diagnostic ->> 'id')::uuid and d.id = (
      select l.id from public.diagnostics l where l.order_id = p_order_id
      order by l.created_at desc limit 1);
    if v_diagnosis is null then
      raise exception using errcode = 'SD002', message = 'Jest nowszy raport diagnostyczny.';
    end if;
  end if;

  -- `print` to sam wybór (identyfikatory i znaczniki), podpowiedź dla następnej wersji.
  return jsonb_build_object('print', coalesce(p_print, '{}'), 'work', v_work,
    'diagnosis', v_diagnosis);
end $$;

drop function public.issue_document(uuid, public.document_type);

-- Nowy dokument albo kolejna wersja (korekta). Wcześniejsze zostają bez zmian.
create function public.issue_document(
  p_order_id uuid, p_type public.document_type, p_print jsonb default null) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
  v_snapshot jsonb;
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  -- Blokada zlecenia porządkuje numery wersji.
  perform 1 from public.service_orders o where o.id = p_order_id for update;
  if not found or p_type is null then
    raise exception using errcode = 'SD002', message = 'Nie ma takiego zlecenia.';
  end if;
  if p_type = 'release'
     and not exists (select 1 from public.order_releases r where r.order_id = p_order_id) then
    raise exception using errcode = 'SD002', message = 'Najpierw zapisz wydanie.';
  end if;
  if p_type = 'intake' and jsonb_typeof(p_print) <> 'null' then
    raise exception using errcode = 'SD002', message = 'Przyjęcie nie ma wyboru treści.';
  end if;
  v_snapshot := private.document_snapshot(p_order_id, p_type);
  if p_type = 'release' then
    v_snapshot := v_snapshot || private.print_selection(p_order_id, nullif(p_print, 'null'));
  end if;
  insert into public.documents (order_id, type, version, snapshot, actor_id)
  select p_order_id, p_type, coalesce(max(d.version), 0) + 1, v_snapshot, v_actor
  from public.documents d where d.order_id = p_order_id and d.type = p_type
  returning id into v_id;
  return v_id;
end $$;

-- Wydanie jak dotąd, dodatkowo przekazuje wybór treści.
create or replace function public.release_order(p_order_id uuid, p_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_status public.order_status;
  v_recipient text := btrim(coalesce(p_payload ->> 'recipient_name', ''));
  v_returned text[];
begin
  if v_actor is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Brak uprawnień.';
  end if;
  select o.status into v_status from public.service_orders o where o.id = p_order_id for update;
  if v_status is null or v_status not in ('ready_for_pickup', 'cancelled', 'uneconomical')
     or exists (select 1 from public.order_releases r where r.order_id = p_order_id) then
    raise exception using errcode = 'SD002', message = 'Tego zlecenia nie można teraz wydać.';
  end if;
  if v_recipient = ''
     or jsonb_typeof(coalesce(p_payload -> 'returned_accessories', '[]')) <> 'array' then
    raise exception using errcode = 'SD002', message = 'Niepełne dane wydania.';
  end if;
  v_returned := array(
    select jsonb_array_elements_text(coalesce(p_payload -> 'returned_accessories', '[]')));
  if not v_returned <@ coalesce(
      (select d.accessories from public.devices d where d.order_id = p_order_id), '{}') then
    raise exception using errcode = 'SD002', message = 'Tego akcesorium nie przyjęto.';
  end if;

  insert into public.order_releases (order_id, employee_id, recipient_name, returned_accessories,
    returned_other, notes, actor_id)
  values (p_order_id, (p_payload ->> 'employee_id')::uuid, v_recipient, v_returned,
    coalesce((p_payload ->> 'returned_other')::boolean, false),
    nullif(btrim(coalesce(p_payload ->> 'notes', '')), ''), v_actor);

  if v_status = 'ready_for_pickup' then
    update public.service_orders set status = 'completed' where id = p_order_id;
    insert into public.order_status_history (order_id, from_status, to_status, actor_id)
    values (p_order_id, v_status, 'completed', v_actor);
  end if;
  return public.issue_document(p_order_id, 'release', p_payload -> 'print');
end $$;

revoke execute on function private.print_selection(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.record_work_log(uuid, jsonb) from public, anon;
revoke execute on function public.issue_document(uuid, public.document_type, jsonb) from public, anon;
grant execute on function public.record_work_log(uuid, jsonb) to authenticated;
grant execute on function public.issue_document(uuid, public.document_type, jsonb) to authenticated;

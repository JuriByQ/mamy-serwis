-- ServiceDesk 2.0, E2 (U4): wybór notatek do kopii dokumentu wydania lub zwrotu.
-- Zaznaczenie notatki to świadome oznaczenie jej kopii jako informacji dla klienta (odstępstwo 11.1
-- projektu UX). Niewybrane i wycofane punkty nie trafiają do danych dokumentu, autorzy też nie.
-- Wybór: print.notes = [{"activity": "...", "points": [uuid, ...]}]; zbiór punktów musi być równy
-- niewycofanym punktom tej czynności w zleceniu, inaczej SD002 (notatka zmieniła się).

create or replace function private.print_selection(p_order_id uuid, p_print jsonb) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_steps jsonb := coalesce(p_print -> 'steps', '[]');
  v_diagnostic jsonb := p_print -> 'diagnostic';
  v_notes jsonb := coalesce(p_print -> 'notes', '[]');
  v_work jsonb;
  v_diagnosis jsonb := '{}';
  v_note jsonb;
  v_chosen uuid[];
  v_active uuid[];
  v_activities text[] := '{}';
  v_points jsonb;
  v_result jsonb := '[]';
begin
  if jsonb_typeof(coalesce(p_print, '{}')) <> 'object' or jsonb_typeof(v_steps) <> 'array'
     or jsonb_typeof(v_notes) <> 'array' then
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

  for v_note in select * from jsonb_array_elements(v_notes) loop
    if jsonb_typeof(v_note -> 'points') <> 'array' or jsonb_array_length(v_note -> 'points') = 0
       or (v_note ->> 'activity') = any (v_activities) then
      raise exception using errcode = 'SD002', message = 'Błędny wybór notatek.';
    end if;
    v_activities := v_activities || (v_note ->> 'activity');
    select array_agg(distinct x::uuid) into v_chosen
    from jsonb_array_elements_text(v_note -> 'points') x;
    select coalesce(array_agg(n.id), '{}') into v_active from public.order_note_points n
    where n.order_id = p_order_id and n.activity = (v_note ->> 'activity')::public.work_activity
      and n.withdrawn_at is null;
    -- Wybrany zbiór ma być dokładnie zbiorem niewycofanych punktów tej czynności (bez powtórzeń).
    if jsonb_array_length(v_note -> 'points') <> cardinality(v_chosen)
       or not (v_chosen <@ v_active and v_active <@ v_chosen) then
      raise exception using errcode = 'SD002', message = 'Notatka zmieniła się. Odśwież stronę.';
    end if;
    select jsonb_agg(n.body order by n.created_at, n.id) into v_points
    from public.order_note_points n
    where n.order_id = p_order_id and n.activity = (v_note ->> 'activity')::public.work_activity
      and n.withdrawn_at is null;
    v_result := v_result || jsonb_build_object('activity', v_note ->> 'activity', 'points', v_points);
  end loop;

  -- `print` to sam wybór (identyfikatory i znaczniki), podpowiedź dla następnej wersji.
  return jsonb_build_object('print', coalesce(p_print, '{}'), 'work', v_work,
    'diagnosis', v_diagnosis)
    || case when jsonb_array_length(v_result) > 0 then jsonb_build_object('notes', v_result)
         else '{}'::jsonb end;
end $$;
revoke execute on function private.print_selection(uuid, jsonb) from public, anon, authenticated;

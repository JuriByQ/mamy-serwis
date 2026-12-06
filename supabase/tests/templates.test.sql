begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'admin@tpl.pgtap.test', '{"role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'prac@tpl.pgtap.test', '{"role":"employee"}'),
  ('00000000-0000-0000-0000-0000000000b4', 'bez@tpl.pgtap.test', '{}');

create function pg_temp.as_user(p_sub text, p_app jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_sub, 'role', 'authenticated',
    'app_metadata', p_app)::text, true)
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2', '{"role":"employee"}');
set local role authenticated;

-- zawartość początkowa i odczyt
select is((select count(*)::int from template_categories), 5, 'pięć kategorii');
select is((select count(*)::int from templates where is_active and created_by is null), 19, 'zawartość początkowa: 19 szablonów');
select is((select count(*)::int from templates t join template_categories c on c.id = t.category_id
  where c.code = 'customer_messages' and t.visibility = 'public'), 6, 'komunikaty dla klienta są publiczne');
select is((select count(*)::int from templates t join template_categories c on c.id = t.category_id
  where c.code <> 'customer_messages' and t.visibility = 'public'), 0, 'reszta wewnętrzna');

-- zapis przez pracownika
create temp table t as select public.save_template(null, '  Mój szablon ', ' Treść  ', 'recommendations', 'internal') as id;
grant select on t to authenticated;
select is((select name || '|' || body from templates where id = (select id from t)), 'Mój szablon|Treść',
  'zapis przycina spacje');
select is((select created_by from templates where id = (select id from t)),
  '00000000-0000-0000-0000-0000000000b2'::uuid, 'autor to zapisujący');
select lives_ok($$select public.save_template((select id from t), 'Mój szablon 2', 'Nowa treść', 'diagnostics', 'public')$$,
  'edycja, także zmiana widoczności na publiczną');
select is((select updated_by from templates where id = (select id from t)),
  '00000000-0000-0000-0000-0000000000b2'::uuid, 'edycja zapisuje, kto zmienił');

-- walidacje
select throws_ok($$select public.save_template(null, ' ', 'x', 'diagnostics', 'internal')$$, 'SD002', null, 'pusta nazwa');
select throws_ok($$select public.save_template(null, 'x', ' ', 'diagnostics', 'internal')$$, 'SD002', null, 'pusta treść');
select throws_ok($$select public.save_template(null, repeat('x', 81), 'x', 'diagnostics', 'internal')$$, 'SD002', null, 'nazwa 81 znaków');
select throws_ok($$select public.save_template(null, 'x', repeat('x', 1001), 'diagnostics', 'internal')$$, 'SD002', null, 'treść 1001 znaków');
select throws_ok($$select public.save_template(null, 'x', 'x', 'nie-ma', 'internal')$$, 'SD002', null, 'nieznana kategoria');
select throws_ok($$select public.save_template(gen_random_uuid(), 'x', 'x', 'diagnostics', 'internal')$$, 'SD002', null, 'nieznany szablon');
select throws_ok($$select public.save_template(null, 'Gotowe do odbioru', 'x', 'customer_messages', 'public')$$, '23505', null,
  'ta sama nazwa w kategorii (bez względu na wielkość liter)');
select throws_ok($$select public.save_template(null, 'Wewn', 'x', 'customer_messages', 'internal')$$, 'SD002', null,
  'komunikat dla klienta nie może być wewnętrzny');
select throws_ok($$select public.save_template(null, 'Pub', 'x', 'internal_notes', 'public')$$, 'SD002', null,
  'notatka wewnętrzna nie może być publiczna');

-- wyłączanie zamiast usuwania
select lives_ok($$select public.set_template_active((select id from t), false)$$, 'wyłączenie');
select is((select is_active from templates where id = (select id from t)), false, 'szablon wyłączony, nadal w tabeli');
select throws_ok($$delete from templates where id = (select id from t)$$, '42501', null, 'bez prawa usuwania');

-- konto bez roli
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b4', '{}');
set local role authenticated;
select throws_ok($$select public.save_template(null, 'Z', 'z', 'diagnostics', 'internal')$$, '42501', null, 'konto bez roli nie zapisuje');
select is((select count(*)::int from templates), 0, 'konto bez roli nie widzi szablonów');

-- audyt
reset role;
select ok(exists (select 1 from audit_logs where entity_type = 'templates' and 'template_created' = any (events))
  and exists (select 1 from audit_logs where entity_type = 'templates' and 'template_changed' = any (events))
  and exists (select 1 from audit_logs where entity_type = 'templates' and 'template_active_changed' = any (events)),
  'audyt: utworzenie, zmiana i zmiana aktywności');

select * from finish();
rollback;

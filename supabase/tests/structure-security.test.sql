begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

-- E9: strażnik strukturalny. Każda przyszła tabela, widok albo funkcja musi spełniać te same zasady.
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 0,
  'każda tabela w public ma włączone RLS');
select is((select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and grantee = 'anon'), 0, 'anon nie ma uprawnień do tabel ani widoków');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'execute')),
  0, 'anon nie wykonuje żadnej funkcji z public');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  0, 'każda funkcja security definer ma ustalony search_path');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'v'
    and not coalesce('security_invoker=true' = any (c.reloptions), false)), 0,
  'każdy widok działa z uprawnieniami wywołującego');
select is(has_schema_privilege('anon', 'private', 'usage'), false, 'anon nie ma dostępu do schematu private');

select * from finish();
rollback;

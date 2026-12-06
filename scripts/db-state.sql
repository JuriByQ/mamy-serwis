-- Odcisk bazy: liczby wierszy, zabezpieczenia i spójność. Tylko odczyt.
-- Porównywany przed kopią i po odtworzeniu (scripts/db-backup.sh, db-restore-check.sh).
select format('wiersze %s.%s=%s', n.nspname, c.relname,
  (xpath('/row/c/text()', query_to_xml(
    format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and (n.nspname in ('public', 'supabase_migrations')
  or (n.nspname = 'auth' and c.relname in ('users', 'identities')))
order by 1;

select 'tabele bez RLS=' || count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

select 'uprawnienia anon do tabel=' || count(*)
from pg_class c join pg_namespace n on n.oid = c.relnamespace,
  unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm')
  and has_table_privilege('anon', c.oid, p);

select 'funkcje dla anon=' || count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'EXECUTE');

-- Prawa, które dostałby każdy NOWY obiekt (np. z następnej migracji).
select 'domyślne prawa dla anon i zalogowanych=' || count(*)
from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace
  and a.grantee in ('anon'::regrole, 'authenticated'::regrole);

select 'prawa zalogowanych=' || md5(string_agg(n.nspname || '.' || c.relname || ':' || p || ':'
  || has_table_privilege('authenticated', c.oid, p), ',' order by (n.nspname || c.relname || p) collate "C"))
from pg_class c join pg_namespace n on n.oid = c.relnamespace,
  unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) p
where n.nspname in ('public', 'private') and c.relkind in ('r', 'v');

select 'funkcje zalogowanych=' || string_agg(n.nspname || '.' || p.proname, ' '
  order by (n.nspname || '.' || p.proname) collate "C")
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private') and has_function_privilege('authenticated', p.oid, 'EXECUTE');

select 'funkcje=' || count(*) || ' ' || md5(string_agg(n.nspname || '.' || p.proname || ':'
  || p.prosecdef || ':' || p.prosrc, ',' order by (n.nspname || '.' || p.proname) collate "C"))
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private');

select 'polityki=' || count(*) from pg_policies where schemaname = 'public';

select 'wyzwalacze=' || count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal;

select 'niespójności=' || count(*) from private.consistency_problems;

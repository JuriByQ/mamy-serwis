begin read only;
select version, name from supabase_migrations.schema_migrations order by version;
select count(*) as tabele, count(*) filter (where not c.relrowsecurity) as bez_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p');
select count(*) as uprawnienia_anon_do_tabel
from pg_class c join pg_namespace n on n.oid = c.relnamespace,
  unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
where n.nspname = 'public' and c.relkind in ('r','p','v','m') and has_table_privilege('anon', c.oid, p);
select count(*) as funkcje_wykonywalne_przez_anon
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'EXECUTE');
select reloptions as opcje_widoku_order_list from pg_class where oid = 'public.order_list'::regclass;
select (select count(*) from public.employees) as pracownicy,
  (select count(*) from public.service_catalog) as uslugi,
  (select count(*) from public.service_orders) as zlecenia,
  (select count(*) from auth.users) as konta;
rollback;

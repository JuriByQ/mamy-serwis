-- Uruchamiane PRZED wczytaniem schema.sql, przy każdym odtwarzaniu (także prawdziwym).
-- Nowy projekt Supabase sam nadaje anon i authenticated prawa do nowych obiektów, a zrzut
-- schematu tego nie cofa: bez tych linii odtworzona baza byłaby otwarta dla anon.
-- To te same polecenia, co na początku pierwszej migracji.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

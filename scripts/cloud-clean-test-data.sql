-- Czyści dane testowe (zlecenia, klienci, dokumenty, czas pracy, notatki, komunikaty) i zostawia
-- słowniki oraz konfigurację: pracownicy, katalog usług, szablony i kategorie, limity SLA, konta.
-- Dziennik zdarzeń (`audit_logs`) zostaje. Numeracja zleceń zaczyna się od nowa.
-- Wszystko w jednej transakcji; wyzwalacze użytkownika wyłączone tylko na czas czyszczenia.
\set ON_ERROR_STOP on
begin;

select 'PRZED' as etap, 'service_orders' as tabela, count(*) from public.service_orders
union all select 'PRZED', 'customers', count(*) from public.customers
union all select 'PRZED', 'documents', count(*) from public.documents;

alter table public.order_releases disable trigger user;
alter table public.quality_checks disable trigger user;
alter table public.order_status_history disable trigger user;
alter table public.order_assignments disable trigger user;
alter table public.diagnostics disable trigger user;
alter table public.work_logs disable trigger user;
alter table public.work_timer_segments disable trigger user;
alter table public.work_timers disable trigger user;
alter table public.order_note_points disable trigger user;
alter table public.order_customer_messages disable trigger user;
alter table public.order_sla_pauses disable trigger user;
alter table public.order_deletions disable trigger user;
alter table public.order_parts disable trigger user;
alter table public.order_services disable trigger user;
alter table public.documents disable trigger user;
alter table public.devices disable trigger user;
alter table public.service_orders disable trigger user;
alter table public.customer_history disable trigger user;
alter table public.customers disable trigger user;
alter table public.monthly_counters disable trigger user;

delete from public.work_timer_segments;
delete from public.work_timers;
delete from public.order_note_points;
delete from public.order_customer_messages;
delete from public.order_sla_pauses;
delete from public.order_deletions;
delete from public.order_releases;
delete from public.quality_checks;
delete from public.documents;
delete from public.work_logs;
delete from public.diagnostics;
delete from public.order_assignments;
delete from public.order_status_history;
delete from public.order_parts;
delete from public.order_services;
delete from public.devices;
delete from public.service_orders;
delete from public.customer_history;
delete from public.customers;
delete from public.monthly_counters;

alter table public.order_releases enable trigger user;
alter table public.quality_checks enable trigger user;
alter table public.order_status_history enable trigger user;
alter table public.order_assignments enable trigger user;
alter table public.diagnostics enable trigger user;
alter table public.work_logs enable trigger user;
alter table public.work_timer_segments enable trigger user;
alter table public.work_timers enable trigger user;
alter table public.order_note_points enable trigger user;
alter table public.order_customer_messages enable trigger user;
alter table public.order_sla_pauses enable trigger user;
alter table public.order_deletions enable trigger user;
alter table public.order_parts enable trigger user;
alter table public.order_services enable trigger user;
alter table public.documents enable trigger user;
alter table public.devices enable trigger user;
alter table public.service_orders enable trigger user;
alter table public.customer_history enable trigger user;
alter table public.customers enable trigger user;
alter table public.monthly_counters enable trigger user;

select 'PO' as etap, 'service_orders' as tabela, count(*) from public.service_orders
union all select 'PO', 'customers', count(*) from public.customers
union all select 'PO', 'documents', count(*) from public.documents
union all select 'ZOSTAJE', 'employees', count(*) from public.employees
union all select 'ZOSTAJE', 'service_catalog', count(*) from public.service_catalog
union all select 'ZOSTAJE', 'templates', count(*) from public.templates
union all select 'ZOSTAJE', 'sla_limits', count(*) from public.sla_limits;

-- Kontrola: żadne wyzwalacze użytkownika nie mogą zostać wyłączone.
select 'wylaczone wyzwalacze (ma byc 0)' as kontrola, count(*)
from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and not t.tgisinternal and t.tgenabled <> 'O';
commit;

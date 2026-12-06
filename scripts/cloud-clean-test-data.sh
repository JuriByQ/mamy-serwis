#!/usr/bin/env bash
# Czyści dane testowe w chmurowym projekcie Development `mamy-serwis` (nieodwracalnie).
# Najpierw pokazuje, co zostanie usunięte (tylko odczyt), potem wymaga wpisania WYCZYSC.
# Hasło wpisuje właściciel; nie jest zapisywane ani wyświetlane.
# Przed uruchomieniem zrób kopię: bash scripts/cloud-backup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
REF=ggtgmkumhxteorjnngia

. scripts/cloud-url.sh
ask_cloud_url "$REF"

echo "== co jest teraz w bazie (tylko odczyt)"
docker exec -i supabase_db_mamy-serwis psql "$URL" -v ON_ERROR_STOP=1 -P pager=off -c "
select 'zlecenia' as tabela, count(*) from public.service_orders
union all select 'klienci', count(*) from public.customers
union all select 'dokumenty', count(*) from public.documents
union all select 'wpisy dziennika', count(*) from public.work_logs
union all select 'zostaje: pracownicy', count(*) from public.employees
union all select 'zostaje: usługi', count(*) from public.service_catalog
union all select 'zostaje: szablony', count(*) from public.templates" 2>&1 | hide

echo
echo "Zostanie usunięte: zlecenia z urządzeniami, częściami, historią, dokumentami, czasem pracy,"
echo "notatkami i komunikatami, klienci razem z historią zmian oraz liczniki numeracji."
echo "Zostaje: pracownicy, katalog usług, szablony, limity SLA, konta i dziennik zdarzeń."
read -r -p "Nieodwracalne. Wpisz WYCZYSC, żeby kontynuować: " OK
[ "$OK" = "WYCZYSC" ] || { echo "Przerwano, nic nie zmieniono."; exit 1; }

docker exec -i supabase_db_mamy-serwis psql "$URL" -v ON_ERROR_STOP=1 -P pager=off \
  < scripts/cloud-clean-test-data.sql 2>&1 | hide
echo "Gotowe."

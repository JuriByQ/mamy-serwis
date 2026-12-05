#!/usr/bin/env bash
# Stosuje migracje w chmurowym projekcie Development `mamy-serwis`.
# Hasło wpisuje właściciel; nie jest zapisywane ani wyświetlane.
set -euo pipefail
cd "$(dirname "$0")/.."
REF=ggtgmkumhxteorjnngia
LOG=cloud-db-push.log

. scripts/cloud-url.sh
ask_cloud_url "$REF"

{
  echo "== plan (bez zmian)"
  supabase db push --db-url "$URL" --dry-run </dev/null 2>&1 | hide
} | tee "$LOG"

read -r -p "Zastosować te migracje w chmurze? Wpisz TAK: " OK
[ "$OK" = "TAK" ] || { echo "Przerwano, nic nie zmieniono."; exit 1; }

{
  echo "== migracje"
  supabase db push --db-url "$URL" --yes </dev/null 2>&1 | hide
  echo "== kontrola (tylko odczyt)"
  docker exec -i supabase_db_mamy-serwis psql "$URL" -v ON_ERROR_STOP=1 -P pager=off < scripts/cloud-db-check.sql 2>&1 | hide
} | tee -a "$LOG"

echo "Gotowe. Wynik jest w pliku $LOG."

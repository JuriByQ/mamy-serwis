#!/usr/bin/env bash
# Kopia chmurowej bazy poza repozytorium i od razu próba jej odtworzenia w jednorazowej
# lokalnej bazie. Chmura jest tylko czytana. Hasło wpisuje właściciel.
# Użycie: scripts/cloud-backup.sh [ref projektu]   (domyślnie Development `mamy-serwis`)
# Wymaga uruchomionego Dockera i lokalnej bazy projektu (`supabase start`).
set -euo pipefail
cd "$(dirname "$0")/.."
REF=${1:-ggtgmkumhxteorjnngia}
OUT="$HOME/ServiceDesk-kopie/$REF-$(date +%Y-%m-%d-%H%M%S)"

. scripts/cloud-url.sh
ask_cloud_url "$REF"

SOURCE_DB_URL="$URL" scripts/db-backup.sh "$OUT"
unset URL
chmod 700 "$HOME/ServiceDesk-kopie" "$OUT"
scripts/db-restore-check.sh "$OUT" | tee "$OUT/odtworzenie.log"

echo "Kopia zawiera dane osobowe i skróty haseł. Nie wysyłaj jej i nie dodawaj do repozytorium."

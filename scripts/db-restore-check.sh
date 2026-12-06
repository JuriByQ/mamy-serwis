#!/usr/bin/env bash
# Odtwarza kopię w JEDNORAZOWYM lokalnym stosie i porównuje odcisk bazy.
# Nie przyjmuje adresu docelowego, więc nie da się nim nadpisać żadnej prawdziwej bazy.
# Użycie: scripts/db-restore-check.sh <katalog z kopią>
set -euo pipefail
REPO=$(cd "$(dirname "$0")/.." && pwd)
DIR=$(cd "${1:?Podaj katalog z kopią.}" && pwd)
for f in roles.sql schema.sql data.sql history_schema.sql history_data.sql state.txt; do
  [ -f "$DIR/$f" ] || { echo "Brak pliku $f w kopii." >&2; exit 1; }
done

WORK=$(mktemp -d)
NAME=mamy-serwis-restore
cleanup() {
  (cd "$WORK" && supabase stop --no-backup </dev/null >/dev/null 2>&1) || true
  rm -rf "$WORK"
}
trap cleanup EXIT
mkdir -p "$WORK/supabase"
# Ta sama konfiguracja, inna nazwa i porty; bez migracji, bo schemat przyjdzie z kopii.
sed -E -e "s/^project_id = .*/project_id = \"$NAME\"/" -e 's/(^|[^0-9])553([0-9]{2})([^0-9]|$)/\1583\2\3/g' \
  "$REPO/supabase/config.toml" >"$WORK/supabase/config.toml"

echo "Uruchamiam jednorazową bazę…"
(cd "$WORK" && supabase start -x studio,imgproxy,edge-runtime,logflare,vector,realtime,storage-api,postgres-meta,mailpit,supavisor,postgrest,kong </dev/null >"$WORK/start.log" 2>&1) ||
  { grep -vi key "$WORK/start.log" >&2; exit 1; }

DB="supabase_db_$NAME"
run() { docker exec -i "$DB" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 "$@"; }

echo "Odtwarzam kopię…"
# roles.sql to ustawienia ról platformy Supabase, które nowy projekt ma sam; aplikacja nie
# tworzy własnych ról, więc nie jest tu odtwarzany.
{
  # Zrzut z chmury zawiera wskazówki platformy (`ALTER COLUMN … SET (pg_attver=…)`), których
  # zwykły Postgres nie zna. To nie jest schemat ani dane, więc te linie pomijamy; nic innego nie.
  cat "$REPO/scripts/db-restore-prepare.sql" "$DIR/schema.sql" "$DIR/history_schema.sql" |
    grep -Ev '^ALTER TABLE ONLY .* ALTER COLUMN .* SET \(pg_attver=[0-9]+\);$'
  echo 'set session_replication_role = replica;'
  # Puste bloki COPY pomijamy: chmura bywa o wersję nowsza niż lokalny stos i ma dodatkowe kolumny
  # w pustych tabelach platformy (np. auth), których lokalny schemat jeszcze nie zna.
  cat "$DIR/data.sql" "$DIR/history_data.sql" | awk '
    held != "" { if ($0 == "\\.") { held = ""; next } print held; held = "" }
    /^COPY .* FROM stdin;$/ { held = $0; next }
    { print }'
} | run --single-transaction >/dev/null

run -At <"$REPO/scripts/db-state.sql" >"$WORK/state.txt"
if diff "$DIR/state.txt" "$WORK/state.txt"; then
  echo "ODTWORZENIE POPRAWNE: $(grep -c . "$WORK/state.txt") pozycji zgodnych."
  grep -E '^(wiersze public\.(customers|service_orders|documents)=|niespójności=|tabele bez RLS=|uprawnienia anon|funkcje dla anon|domyślne prawa)' "$WORK/state.txt"
else
  echo "ODTWORZENIE NIEZGODNE (< kopia, > odtworzona baza)" >&2
  exit 1
fi

#!/usr/bin/env bash
# Kopia bazy do podanego katalogu. Tylko odczyt źródła.
# Użycie: SOURCE_DB_URL=... scripts/db-backup.sh <katalog>
# Adres z hasłem podaje się w zmiennej, żeby nie trafił do plików ani na ekran.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${1:?Podaj katalog na kopię.}
URL=${SOURCE_DB_URL:?Ustaw SOURCE_DB_URL.}
# Klient psql z kontenera lokalnego stosu; adres lokalny widzi on pod inną nazwą.
CLIENT=${PSQL_CONTAINER:-supabase_db_mamy-serwis}
INSIDE=${URL/@127.0.0.1:/@host.docker.internal:}

umask 077
mkdir -p "$OUT"
hide() { sed -E 's#(postgres(ql)?://[^:@ ]+):[^@ ]+@#\1:***@#g'; }
dump() {
  local file=$1
  shift
  supabase db dump --db-url "$URL" -f "$OUT/$file" "$@" </dev/null 2>&1 | hide
}

dump roles.sql --role-only
dump schema.sql
# Dane aplikacji i konta. Bez sesji i jednorazowych tokenów (po odtworzeniu trzeba się zalogować)
# oraz bez Storage, którego aplikacja nie używa.
dump data.sql --data-only --use-copy --schema public,auth \
  --exclude auth.sessions,auth.refresh_tokens,auth.mfa_amr_claims,auth.one_time_tokens,auth.flow_state
dump history_schema.sql --schema supabase_migrations
dump history_data.sql --data-only --use-copy --schema supabase_migrations
docker exec -i "$CLIENT" psql "$INSIDE" -qAt -v ON_ERROR_STOP=1 < scripts/db-state.sql >"$OUT/state.txt"
chmod 600 "$OUT"/*
echo "Kopia zapisana: $OUT"

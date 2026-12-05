#!/usr/bin/env bash
# Stosuje migracje w chmurowym projekcie Development `mamy-serwis`.
# Hasło wpisuje właściciel; nie jest zapisywane ani wyświetlane.
set -euo pipefail
cd "$(dirname "$0")/.."
REF=ggtgmkumhxteorjnngia
LOG=cloud-db-push.log

read -r -p "Wklej adres 'Session pooler' z panelu Supabase (przycisk Connect): " URI
read -r -s -p "Hasło bazy (nie będzie widoczne): " PASS
echo

# Przyjmuje wyłącznie adres projektu mamy-serwis i wstawia zakodowane hasło.
URL=$(URI="$URI" PASS="$PASS" REF="$REF" python3 -I -c '
import os, re, sys, urllib.parse
ref = os.environ["REF"]
m = re.fullmatch(r"postgres(?:ql)?://([^:@/]+)(?::.*)?@([A-Za-z0-9.-]+):(\d+)/postgres", os.environ["URI"].strip())
if not m:
    sys.exit("To nie wygląda na adres połączenia z bazą.")
user, host, port = m.groups()
pooler = user == f"postgres.{ref}" and host.endswith(".pooler.supabase.com")
direct = user == "postgres" and host == f"db.{ref}.supabase.co"
if not (pooler or direct) or port != "5432":
    sys.exit(f"Odmowa: to nie jest adres projektu {ref} na porcie 5432.")
password = urllib.parse.quote(os.environ["PASS"], safe="")
print(f"postgresql://{user}:{password}@{host}:{port}/postgres")
')
unset PASS

hide() { sed -E 's#(postgres(ql)?://[^:@ ]+):[^@ ]+@#\1:***@#g'; }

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

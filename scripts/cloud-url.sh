# Wspólne dla skryptów chmurowych (wczytywane przez source).
# ask_cloud_url <ref> pyta o adres i hasło, przyjmuje wyłącznie projekt <ref> i ustawia URL.
# Hasło wpisuje właściciel; nie jest zapisywane ani wyświetlane.
ask_cloud_url() {
  local URI PASS
  read -r -p "Wklej adres 'Session pooler' z panelu Supabase (przycisk Connect): " URI
  read -r -s -p "Hasło bazy (nie będzie widoczne): " PASS
  echo

  # Przyjmuje wyłącznie adres wskazanego projektu i wstawia zakodowane hasło.
URL=$(URI="$URI" PASS="$PASS" REF="$1" python3 -I -c '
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
}

hide() { sed -E 's#(postgres(ql)?://[^:@ ]+):[^@ ]+@#\1:***@#g'; }

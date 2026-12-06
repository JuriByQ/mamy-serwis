# Mamy-Serwis (ServiceDesk 2.0)

Pełne zasady: skill `mamy-serwis` (`.claude/skills/mamy-serwis/SKILL.md`). Najważniejsze:

- **Dokumentacja Next.js przed kodem.** Next.js 16 ma zmiany łamiące zgodność. Przed zmianą kodu Next.js przeczytaj właściwy przewodnik w `node_modules/next/dist/docs/`.
- **Uproszczenie przed wpisem.** Gdy etap zmienił kod, uruchom skill `simplify` na jego zmianach, ponów testy i dopiero wtedy zrób wpis.
- **Wpis po każdym etapie.** Po zakończeniu etapu (P0.x, U1–U4, poprawka, migracja chmury) dopisz wpis w `IMPLEMENTATION_LOG.md` po polsku, w istniejącym formacie. Czego nie uruchomiono, oznacz `NOT RUN`. Etap bez wpisu nie jest gotowy.
- **Interfejs po polsku**, strefa Europe/Warsaw. Przy zmianach wyglądu użyj `frontend-design`.
- **Baza:** skille `supabase` i `supabase-postgres-best-practices`; migracja → lokalnie → `npm run test:db` → dopiero chmura.

# mamy-serwis (ServiceDesk 2.0)

Prywatna aplikacja do zarządzania zleceniami serwisowymi. Interfejs po polsku, strefa `Europe/Warsaw`.

**Stan:** P0.1 (szkielet) oraz lokalne części P0.3 (logowanie administratora), P0.4 (tabele, RLS, audyt), P0.5 (baza klientów, pracownicy), P0.6 (formularz urządzenia, usługi, lista części) i P0.7 (zapis zleceń i numeracja w bazie). Działa też P0.8 (przyjęcie zlecenia z ekranu, ekran zlecenia) i P0.9 (listy z filtrami, kolejki, statusy z historią, wyszukiwarka, panel główny). Działa też P0.10 (kontrola jakości, wydanie i zwrot, wydruki A4 przyjęcia i wydania). Działa też P0.11 (raporty diagnostyczne) oraz P0.12 (dziennik pracy, stoper kroków serwisu i wybór treści wydruku wydania). Działa też P0.13 (oś czasu zlecenia, historia zmian klienta, kontrola spójności i zapis błędów).

**Nazwa i logo:** aplikacja nazywa się „mamyserwis” (menu, ikony, ekran logowania, tytuły kart).

**Przebudowa interfejsu U1:** cztery pozycje menu (Dziś, Zlecenia, Klienci, Ustawienia) i „+ Nowe zlecenie”, na telefonie pasek na dole. W „Zleceniach” widoki (np. Po terminie, Bez technika, Diagnostyka) i tryby Lista, Według techników, Aktywność.

**Przebudowa interfejsu U2:** ekran zlecenia bez zakładek: pasek etapów, usterka z jednym głównym przyciskiem, „+ Dodaj wpis” i „•••”, „Przebieg” z filtrami, z boku stoper i zwijane sekcje; na telefonie dolny pasek działań. Stare adresy zakładek przekierowują.

**Przebudowa interfejsu U3:** przyjęcie zlecenia w czterech krokach (Klient, Urządzenie, Usterka i usługi, Podsumowanie): wyszukiwanie klienta w trakcie pisania, typ, uszkodzenia, akcesoria i usługi jako przełączniki, rzadsze pola pod „Więcej”, „Wstecz” przeglądarki cofa o krok.

## Wymagania

Node.js 22.12 lub nowszy, npm, Docker i Supabase CLI.

## Uruchomienie

```bash
npm install
```

```bash
supabase start
```

```bash
npm run db:test-users
```

```bash
npm run dev
```

`db:test-users` tworzy `.env.local` i lokalne konta testowe; e-mail i hasło administratora są w `tests/fixtures/local-users.local.json` (poza gitem). Lokalna baza używa portów `553xx`.

## Sprawdzenia

| Polecenie | Co robi |
|---|---|
| `npm run typecheck` | typy tras i TypeScript |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier |
| `npm run test` | testy jednostkowe (Vitest) |
| `npm run test:db` | testy bazy (pgTAP) |
| `npm run test:integration` | testy na lokalnym Supabase |
| `npm run build` | build produkcyjny |
| `npm run e2e` | testy w przeglądarce (Playwright), po `npm run build` |

Przy pierwszym uruchomieniu testów w przeglądarce: `npx playwright install chromium`.

## CI

`.github/workflows/ci.yml` przy każdym pushu i pull requeście: typy, lint, format, testy jednostkowe, audyt zależności, tymczasowa baza Supabase, testy bazy i integracyjne, build, kontrola paczki przeglądarki (`scripts/check-bundle.mjs`) i testy w przeglądarce.

## Kopia i odtworzenie

Kopia chmurowej bazy (hasło wpisuje się w terminalu; wymaga Dockera i `supabase start`):

```bash
scripts/cloud-backup.sh
```

Kopia trafia do `~/ServiceDesk-kopie/`, poza repozytorium, i od razu jest odtwarzana w jednorazowej lokalnej bazie, która potem znika. Wynik `ODTWORZENIE POPRAWNE` oznacza zgodne liczby wierszy, uprawnienia, funkcje, polityki, wyzwalacze i spójność. Pliki zawierają dane osobowe i skróty haseł i nie są dodatkowo szyfrowane.

Odtworzenie po utracie danych, do **nowego, pustego** projektu Supabase (nigdy na działający bez osobnej decyzji), w jednej transakcji, w tej kolejności:

1. `scripts/db-restore-prepare.sql` (bez tego odtworzona baza byłaby otwarta dla `anon`),
2. `schema.sql`, `history_schema.sql` z kopii,
3. `set session_replication_role = replica;`
4. `data.sql`, `history_data.sql` z kopii.

Potem `scripts/db-state.sql` ma dać to samo co `state.txt` z kopii. W nowym projekcie trzeba jeszcze ustawić Auth (rejestracja wyłączona, hasło min. 12 znaków) i nowe zmienne w Vercelu; wszyscy logują się od nowa. Kopia nie obejmuje Storage (aplikacja go nie używa) ani ustawień projektu.

## Dokumenty

`SERVICEDESK_ROADMAP.md`, `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_LOG.md`, `AUDIT_REPORT.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `TEST_REPORT.md`, `docs/SERVICEDESK_PROMPT.md`.

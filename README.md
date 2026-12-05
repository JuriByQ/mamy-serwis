# mamy-serwis (ServiceDesk 2.0)

Prywatna aplikacja do zarządzania zleceniami serwisowymi. Interfejs po polsku, strefa `Europe/Warsaw`.

**Stan:** P0.1 (szkielet) oraz lokalne części P0.3 (logowanie administratora), P0.4 (tabele, RLS, audyt), P0.5 (baza klientów, pracownicy), P0.6 (formularz urządzenia, usługi, lista części) i P0.7 (zapis zleceń i numeracja w bazie). Działa też P0.8 (przyjęcie zlecenia z ekranu, ekran zlecenia) i P0.9 (listy z filtrami, kolejki, statusy z historią, wyszukiwarka, panel główny). Działa też P0.10 (kontrola jakości, wydanie i zwrot, wydruki A4 przyjęcia i wydania). Działa też P0.11 (raporty diagnostyczne) oraz P0.12 (dziennik pracy, stoper kroków serwisu i wybór treści wydruku wydania). Działa też P0.13 (oś czasu zlecenia, historia zmian klienta, kontrola spójności i zapis błędów).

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

## Dokumenty

`SERVICEDESK_ROADMAP.md`, `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_LOG.md`, `AUDIT_REPORT.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `TEST_REPORT.md`, `docs/SERVICEDESK_PROMPT.md`.

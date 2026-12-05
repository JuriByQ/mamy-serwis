# mamy-serwis (ServiceDesk 2.0)

Prywatna aplikacja do zarządzania zleceniami serwisowymi. Interfejs po polsku, strefa `Europe/Warsaw`.

**Stan:** gotowy etap P0.1 (szkielet i nawigacja). Logowania, bazy danych i funkcji serwisowych jeszcze nie ma.

## Wymagania

Node.js 22.12 lub nowszy, npm. Od etapu P0.3 także Docker i Supabase CLI.

## Uruchomienie

```bash
npm install
```

```bash
npm run dev
```

## Sprawdzenia

| Polecenie | Co robi |
|---|---|
| `npm run typecheck` | typy tras i TypeScript |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier |
| `npm run test` | testy jednostkowe (Vitest) |
| `npm run build` | build produkcyjny |
| `npm run e2e` | testy w przeglądarce (Playwright), po `npm run build` |

Przy pierwszym uruchomieniu testów w przeglądarce: `npx playwright install chromium`.

## Dokumenty

`SERVICEDESK_ROADMAP.md`, `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_LOG.md`, `AUDIT_REPORT.md`, `ARCHITECTURE.md`, `TEST_REPORT.md`, `docs/SERVICEDESK_PROMPT.md`.

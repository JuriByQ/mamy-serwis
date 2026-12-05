# Raport testów

## P0.3 (lokalnie), 2026-12-05, gałąź `feature/p0-3-auth`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 15/15 |
| Integration (lokalny Supabase) | PASS | 2/2 |
| E2E (Chromium) | PASS | 30/30; ostrzeżenia serwera pochodzą z testu zepsutego ciasteczka |
| Security | PARTIAL | testy dostępu w E2E, `npm audit` 0, brak klucza serwisowego w `src/` i `.next/static`; brak jeszcze tabel i RLS |
| CI | NOT RUN | P0.2 |

| Test | Wynik |
|---|---|
| T01 logowanie administratora | PASS lokalnie |
| T02 dostęp bez logowania zablokowany | PASS lokalnie |
| T03 publiczna rejestracja niedostępna | PASS lokalnie |
| T04–T32 | NOT RUN |

Wszystkie powyższe do powtórzenia na środowisku w chmurze. Przed implementacją testy unit (brak modułu) i E2E logowania (17/17 porażek) były czerwone. T03 zależy od konfiguracji i przeszedł od pierwszego uruchomienia.

## P0.1, 2026-12-05 (lokalnie, macOS, Node 22.23.4)

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript (`npm run typecheck`) | PASS | kod 0 |
| Lint (`npm run lint`) | PASS | kod 0 |
| Format (`npm run format:check`) | PASS | kod 0 |
| Unit (`npm run test`) | PASS | 9/9 |
| Build (`npm run build`) | PASS | kod 0 |
| E2E (`npm run e2e`, Chromium) | PASS | 13/13 |
| Integration | NOT RUN | nie ma jeszcze czego integrować |
| Security | NOT RUN | `npm audit`: 0 podatności; brak logowania i bazy |
| CI | NOT RUN | P0.2 |

Testy napisane przed kodem i widziane jako nieprzechodzące: unit (brak modułu `navigation`), E2E (13/13 porażek na szablonie).

## Testy akceptacyjne T01–T32

Wszystkie: NOT RUN.

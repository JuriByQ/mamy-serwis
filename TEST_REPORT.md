# Raport testów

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

# Architektura

Modularny monolit Next.js (App Router). Opisuje stan faktyczny po P0.1.

## Co jest

| Ścieżka | Zawartość |
|---|---|
| `src/app/` | layout, 10 tras z nawigacji (na razie strony zastępcze), polska strona 404 |
| `src/components/` | `AppShell`, `SidebarNav`, `ModulePlaceholder`, `ui/` (shadcn, baza Base UI) |
| `src/lib/` | `navigation.ts` (pozycje menu i `activeHref`), `utils.ts` |
| `tests/unit/`, `e2e/` | Vitest i Playwright |

Puste katalogi `src/modules/`, `tests/integration/`, `supabase/` czekają na kolejne etapy.

## Decyzje techniczne

- TypeScript `~6.0.3`: narzędzia lint nie obsługują wersji 7.
- ESLint 9: wtyczki z `eslint-config-next` nie deklarują obsługi wersji 10.
- `cacheComponents` z szablonu Next.js wyłączone: ekrany będą zależne od sesji i bieżących danych.

## Zaplanowane, jeszcze niezbudowane

Reguły spójności (numeracja, tworzenie zleceń, statusy, przypisania, wydanie) jako funkcje PostgreSQL, Server Actions z walidacją Zod, RLS na każdej tabeli. Szczegóły w `IMPLEMENTATION_PLAN.md`.

## Środowiska

Chmurowy projekt Supabase na osobnym koncie (`ggtgmkumhxteorjnngia`, `eu-west-1`) ma pełnić rolę Development pod nazwą `mamy-serwis`. Aplikacja jeszcze się z nim nie łączy. Production i Vercel nie istnieją.

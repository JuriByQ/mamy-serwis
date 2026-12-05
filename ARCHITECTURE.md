# Architektura

Modularny monolit Next.js (App Router). Opisuje stan faktyczny po lokalnej części P0.8.

## Co jest

| Ścieżka | Zawartość |
|---|---|
| `src/app/(app)/` | chronione trasy z nawigacji (na razie strony zastępcze) |
| `src/app/logowanie/`, `src/modules/auth/` | ekran, formularz i akcje logowania i wylogowania |
| `src/modules/customers/`, `src/modules/employees/` | walidacja, odczyty, akcje i formularze; każdy odczyt i akcja woła `requireAdmin()` |
| `src/modules/devices/`, `src/modules/intake/`, `src/modules/services/` | listy i walidacja urządzeń, formularz przyjęcia z zapisem, katalog usług, części |
| `src/modules/orders/` | dane przyjęcia, statusy i przeterminowanie, odczyt zlecenia |
| `src/proxy.ts`, `src/lib/auth/`, `src/lib/supabase/` | odświeżanie sesji i kontrola dostępu |
| `supabase/config.toml` | lokalny Supabase `mamy-serwis`, porty `553xx` |
| `src/components/` | `AppShell`, `SidebarNav`, `ModulePlaceholder`, `ui/` (shadcn, baza Base UI) |
| `src/lib/` | `navigation.ts` (pozycje menu i `activeHref`), `utils.ts` |
| `tests/unit/`, `e2e/` | Vitest i Playwright |

Model danych: `supabase/migrations/`, testy bazy w `supabase/tests/`, opis w `DATABASE_SCHEMA.md`. Aplikacja czyta i zapisuje klientów oraz pracowników.

## Decyzje techniczne

- TypeScript `~6.0.3`: narzędzia lint nie obsługują wersji 7.
- ESLint 9: wtyczki z `eslint-config-next` nie deklarują obsługi wersji 10.
- `cacheComponents` z szablonu Next.js wyłączone: ekrany będą zależne od sesji i bieżących danych.

## Zaplanowane, jeszcze niezbudowane

Reguły spójności (numeracja, tworzenie zleceń, statusy, przypisania, wydanie) jako funkcje PostgreSQL, Server Actions z walidacją Zod. Szczegóły w `IMPLEMENTATION_PLAN.md`.

## Środowiska

Chmurowy projekt Supabase na osobnym koncie (`ggtgmkumhxteorjnngia`, `eu-west-1`) ma pełnić rolę Development pod nazwą `mamy-serwis`. Aplikacja jeszcze się z nim nie łączy. Production i Vercel nie istnieją.

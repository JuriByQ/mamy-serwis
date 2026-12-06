# Architektura

Modularny monolit Next.js (App Router). Opisuje stan faktyczny po lokalnej części P0.14 i przebudowie U1, U2 oraz U3.

## Co jest

| Ścieżka | Zawartość |
|---|---|
| `src/app/(app)/` | chronione trasy: „Dziś” (`/`), `/zlecenia`, `/klienci`, `/ustawienia`, ekrany zlecenia, przyjęcia i dokumentu |
| `src/app/logowanie/`, `src/modules/auth/` | ekran, formularz i akcje logowania i wylogowania |
| `src/modules/customers/`, `src/modules/employees/` | walidacja, odczyty, akcje i formularze; każdy odczyt i akcja woła `requireStaff()` (admin lub pracownik); Ustawienia: pracownicy, konta i usługi `requireAdmin()`, szablony `requireStaff()` (E3) |
| `src/modules/devices/`, `src/modules/intake/`, `src/modules/services/` | listy i walidacja urządzeń, formularz przyjęcia z zapisem, katalog usług, części; kroki przyjęcia (`steps.ts`, `intake-form.tsx`, `customer-picker.tsx`, `step-device.tsx`, `step-service.tsx`, `toggles.tsx`): jeden formularz, panele ukrywane atrybutem `hidden`, krok w `history.pushState`, serwer zwraca numer kroku i nazwy pól z błędami |
| `src/modules/orders/` | dane przyjęcia, statusy i dozwolone przejścia, listy z filtrami, wyszukiwanie, zmiana statusu i technika, oś czasu zlecenia (`timeline.ts`), widoki i tryby listy w adresie (`views.ts`: `widok`, `tryb`, `typ`), tablica techników i aktywność; ekran zlecenia: etapy i dozwolone działania (`stage.ts`), „Przebieg” (`feed.ts`, `feed-view.tsx`), nagłówek, karta boczna, powrót do listy (`back-link.tsx`) |
| `src/modules/diagnostics/` | raporty diagnostyczne: walidacja, zapis, formularz i lista |
| `src/modules/work-logs/` | dziennik pracy i stoper (wybrana czynność i inne otwarte pomiary): walidacja, zapis, formularze |
| `src/modules/notes/` | punkty notatek przy czynności (E2a): reguły (`points.ts`), akcje, pole pod stoperem; wybór do wydruku jest w `documents/print-picker.tsx` |
| `src/modules/documents/` | kontrola jakości, wydanie i zwrot, dokumenty: opis snapshotu, lista, kartka A4 do druku |
| `src/proxy.ts`, `src/lib/auth/`, `src/lib/supabase/` | odświeżanie sesji i kontrola dostępu |
| `supabase/config.toml` | lokalny Supabase `mamy-serwis`, porty `553xx` |
| `src/components/` | `AppShell`, `GlobalSearch`, `SidebarNav`, `ModulePlaceholder`, `ui/` (shadcn, baza Base UI) |
| `src/lib/` | `navigation.ts` (menu, przycisk nowego zlecenia i `activeHref`), `utils.ts`, `log-error.ts` (zapis błędów: tylko operacja i kod) |
| `tests/unit/`, `e2e/` | Vitest i Playwright |
| `.github/workflows/ci.yml` | CI na GitHubie na tymczasowej bazie |
| `scripts/` | konta testowe, migracje i kopie chmury, odtwarzanie próbne, kontrola paczki przeglądarki |

Model danych: `supabase/migrations/`, testy bazy w `supabase/tests/`, opis w `DATABASE_SCHEMA.md`. Aplikacja czyta i zapisuje klientów oraz pracowników.

## Decyzje techniczne

- Dawne ekrany (`/zlecenia/nieprzypisane`, `/kolejki`, `/diagnostyka`, `/dziennik`, `/dokumenty`) są widokami `/zlecenia`; stare adresy przekierowuje `next.config.ts` (tymczasowo, z parametrami).
- Kolory i wspólne klasy `sd-*` w `src/app/globals.css`; wzór wyglądu w `docs/superpowers/specs/2026-12-06-nowy-ui-mapa.md`.
- Dokumenty to wydruk HTML z przeglądarki ze snapshotu zbudowanego w bazie; PDF-ów nie archiwizujemy (założenie do D9).
- TypeScript `~6.0.3`: narzędzia lint nie obsługują wersji 7.
- ESLint 9: wtyczki z `eslint-config-next` nie deklarują obsługi wersji 10.
- `cacheComponents` z szablonu Next.js wyłączone: ekrany będą zależne od sesji i bieżących danych.

## Zaplanowane, jeszcze niezbudowane

Dokończenie odbioru (P0.14: CI na GitHubie, T28, kopia chmury) oraz wdrożenie produkcyjne. Szczegóły w `IMPLEMENTATION_PLAN.md`.

## Środowiska

Chmurowy projekt Supabase na osobnym koncie (`ggtgmkumhxteorjnngia`, `eu-west-1`) ma pełnić rolę Development pod nazwą `mamy-serwis`. Ma zastosowane migracje P0.4–P0.13 (ze stoperem); podgląd gałęzi na Vercelu łączy się z nim i logowanie administratora działa. Vercel: właściciel podpiął repozytorium do dwóch projektów (`mamy-serwis`, `mamyserwis`); `vercel.json` ustawia Next.js i budowanie przechodzi. Zmienne środowiskowe ma tylko `mamy-serwis`; zbędny `mamyserwis` ich nie ma. Produkcji z działającą aplikacją nie ma (`main` to P0.1).

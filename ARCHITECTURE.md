# Architektura

Modularny monolit Next.js 16 (App Router) z bazą Supabase. Dokument opisuje stan faktyczny po etapach P0.1–P0.13, przebudowie ekranów U1–U3 i rozszerzeniu E1a–E9 (wszystko w `main`). Opis funkcji: [`docs/FUNKCJE.md`](docs/FUNKCJE.md), uzasadnienia: [`docs/DECYZJE.md`](docs/DECYZJE.md), mapa plików: [`docs/PLIKI.md`](docs/PLIKI.md).

## Warstwy i przepływ danych

```
Przeglądarka
   │  żądanie
   ▼
src/proxy.ts ──► sprawdza sesję (getUser), niezalogowanych odsyła na /logowanie
   │
   ▼
Strona serwerowa (src/app/(app)/…)
   │  requireStaff() / requireAdmin()
   │  odczyt: src/modules/<obszar>/queries.ts
   ▼
Supabase (PostgREST, kontekst sesji użytkownika)
   │  RLS według roli z app_metadata
   ▼
PostgreSQL: tabele, widoki security_invoker, funkcje security definer

Zapis:  formularz ─► akcja serwerowa (actions.ts) ─► walidacja Zod ─► funkcja bazy (RPC) ─► transakcja + audyt
```

Zasady przepływu:

1. **Odczyt na serwerze.** Strony pobierają dane z kontekstem zalogowanego użytkownika, więc RLS decyduje, co zobaczy. Aplikacja nie używa klucza `service_role`.
2. **Zapis przez funkcje bazy.** Operacje wielotabelowe (przyjęcie, zmiana statusu, stoper, wydanie, anonimizacja) są jedną transakcją w bazie i zapisują audyt.
3. **Reguły żyją w bazie.** Interfejs (np. tabela przejść w `orders/status.ts`) tylko podpowiada, a baza odrzuca niedozwolone operacje.
4. **Tolerancyjne odczyty.** Zapytania do nowszych tabel (SLA, sesje stopera, statystyki) zwracają pusty wynik, gdy migracji jeszcze nie ma, żeby ekran się otwierał.

## Co gdzie jest

| Ścieżka                                         | Zawartość                                                                                                                                                  |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/(app)/`                                | Chronione trasy: Dziś (`/`), `/zlecenia` (lista, `nowe`, `[id]`, `statystyki`, `usuniete`), `/klienci`, `/dokumenty/[id]`, `/ustawienia`.                  |
| `src/app/logowanie/`, `src/app/rejestracja/`    | Publiczne ekrany logowania i rejestracji konta (bez roli konto niczego nie widzi).                                                                         |
| `src/proxy.ts`, `src/lib/auth/`, `src/lib/supabase/` | Odświeżanie sesji, rozpoznanie roli z `app_metadata`, strażnicy `requireStaff` i `requireAdmin`, klient Supabase serwera.                              |
| `src/modules/auth/`                             | Logowanie, wylogowanie, rejestracja.                                                                                                                       |
| `src/modules/customers/`, `employees/`          | Klienci (normalizacja telefonu, historia zmian, anonimizacja) i pracownicy (konta, aktywność). Odczyty i akcje wołają `requireStaff()`; zarządzanie pracownikami i usługami `requireAdmin()`. |
| `src/modules/devices/`, `intake/`, `services/`  | Urządzenia, przyjęcie zlecenia w krokach (jeden formularz, panele ukrywane atrybutem `hidden`, krok w `history.pushState`), części (D19), katalog usług.   |
| `src/modules/orders/`                           | Statusy i przejścia, listy i widoki (adres), wyszukiwanie, ekran zlecenia, oś zdarzeń (`timeline.ts`), podsumowanie (`summary.ts`), usuwanie logiczne.      |
| `src/modules/diagnostics/`                      | Raporty diagnostyczne (niezmienne, korekta to nowy raport).                                                                                                |
| `src/modules/work-logs/`                        | Dziennik pracy z korektami, stoper, sesje i odcinki (D30, D31).                                                                                            |
| `src/modules/notes/`, `messages/`, `templates/` | Notatki punktowe, komunikaty dla klienta (szkic, publikacja, wycofanie), szablony tekstów.                                                                 |
| `src/modules/documents/`                        | Kontrola jakości, wydanie i zwrot, dokumenty z zapisanej kopii danych, wybór treści wydruku, kartka A4.                                                    |
| `src/modules/sla/`, `stats/`                    | Znacznik i limity SLA, trzy czasy, statystyki (funkcje bazy tylko do odczytu).                                                                             |
| `src/components/`, `src/lib/`                   | Powłoka aplikacji, menu, wyszukiwarka, komponenty `ui/` (shadcn na Base UI), nawigacja, pomocnicze funkcje i zapis błędów bez danych osobowych.            |
| `supabase/migrations/`, `supabase/tests/`       | 25 migracji i 27 testów pgTAP (w tym strażnik strukturalny bezpieczeństwa).                                                                                |
| `tests/`, `e2e/`                                | Testy jednostkowe (Vitest), integracyjne i E2E (Playwright).                                                                                               |
| `scripts/`                                      | Konta testowe, kopie i odtworzenia (lokalne i chmurowe), wdrożenie migracji, kontrola paczki przeglądarki.                                                 |
| `.github/workflows/ci.yml`                      | CI na GitHubie na tymczasowej bazie.                                                                                                                       |

Szczegółowa mapa plików: [`docs/PLIKI.md`](docs/PLIKI.md). Model danych: [`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md).

## Konwencje

- **Struktura modułu:** `actions.ts` (zapis), `queries.ts` (odczyt), `schema.ts` (Zod), komponenty `*.tsx`, czysta logika w pozostałych `*.ts` (testowana jednostkowo bez bazy).
- **Każdy chroniony odczyt i akcja** zaczyna się od `requireStaff()` lub `requireAdmin()`.
- **Formularze** używają `onSubmit` zamiast `action` tam, gdzie błąd nie może czyścić pól.
- **Komunikaty błędów** są po polsku i prostym językiem; kody błędów bazy (`42501`, `SD002`–`SD007`) tłumaczy warstwa akcji.
- **Wartości pieniężne** w groszach w logice, zapis i wyświetlanie z polskim formatem.
- **Czas** w UTC w bazie; numeracja i dni statystyk w strefie `Europe/Warsaw`.
- **Dokumenty i wydruki** to HTML z zapisanej kopii danych (`documents.snapshot`); PDF-ów nie archiwizujemy (D9).

## Decyzje techniczne

- Dawne ekrany (`/zlecenia/nieprzypisane`, `/kolejki`, `/diagnostyka`, `/dziennik`, `/dokumenty`) są widokami `/zlecenia`; stare adresy przekierowuje `next.config.ts` (tymczasowo, z parametrami).
- Kolory i wspólne klasy `sd-*` w `src/app/globals.css`; wzór wyglądu w `docs/superpowers/specs/2026-12-06-nowy-ui-mapa.md`.
- TypeScript `~6.0.3`: narzędzia lint nie obsługują wersji 7.
- ESLint 9: wtyczki z `eslint-config-next` nie deklarują obsługi wersji 10.
- `cacheComponents` z szablonu Next.js wyłączone: ekrany zależą od sesji i bieżących danych.
- Pełne uzasadnienia (baza zamiast aplikacji, tabele tylko do dopisywania, SLA, snapshot): [`docs/DECYZJE.md`](docs/DECYZJE.md).

## Środowiska

| Środowisko   | Baza                                                                              | Aplikacja                                              | Uwagi                                                                                     |
| ------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Lokalne      | Supabase CLI, projekt `mamy-serwis`, API 55321, baza 55322                        | `npm run dev` (3000) i testy E2E na zbudowanej aplikacji (3100) | Porty inne niż domyślne, żeby nie kolidować z innymi projektami.                |
| CI           | Tymczasowa baza uruchamiana w GitHub Actions                                      | Zbudowana aplikacja                                    | Bez sekretów projektu, losowe konta testowe.                                              |
| Development / obecnie używane w chmurze | Supabase `ggtgmkumhxteorjnngia` (`eu-west-1`), wszystkie 25 migracji, rejestracja i potwierdzanie e-maila włączone | Vercel `mamy-serwis.vercel.app` (z gałęzi `main`) | Odbiór właściciela odbywa się tutaj. Zbędny drugi projekt Vercel `mamyserwis` pomijamy. |
| Produkcja z prawdziwymi klientami | osobny projekt Supabase (jeszcze niezałożony)                  | osobne wdrożenie                                       | Dopiero po D8 (D17 ustalone: 1 rok); każdy krok za osobną zgodą (D40).                                    |

Migracje do chmury wdraża `scripts/cloud-db-push.sh` po zweryfikowanej kopii i próbie odtworzenia (`cloud-backup.sh`, `db-restore-check.sh`), za zgodą właściciela.

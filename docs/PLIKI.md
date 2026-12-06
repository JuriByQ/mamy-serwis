# Mapa plików

Przewodnik po repozytorium: co leży w którym katalogu i za co odpowiada każdy ważniejszy plik. Opis działania aplikacji jest w [`FUNKCJE.md`](FUNKCJE.md), a uzasadnienia w [`DECYZJE.md`](DECYZJE.md).

## Spis treści

1. [Korzeń repozytorium](#1-korzeń-repozytorium)
2. [`src/app`: strony i trasy](#2-srcapp-strony-i-trasy)
3. [`src/components` i `src/lib`: wspólne elementy](#3-srccomponents-i-srclib-wspólne-elementy)
4. [`src/modules`: logika według obszarów](#4-srcmodules-logika-według-obszarów)
5. [`supabase`: baza danych](#5-supabase-baza-danych)
6. [`tests` i `e2e`: testy](#6-tests-i-e2e-testy)
7. [`scripts`: narzędzia operacyjne](#7-scripts-narzędzia-operacyjne)
8. [`.github`, `docs` i dokumenty projektu](#8-github-docs-i-dokumenty-projektu)

Konwencja w modułach: `actions.ts` to akcje serwerowe (zapis), `queries.ts` to odczyty, `schema.ts` to walidacja Zod, pliki `*.tsx` to komponenty, a pozostałe `*.ts` to czysta logika bez zależności od bazy (łatwa do testów jednostkowych).

---

## 1. Korzeń repozytorium

| Plik                                | Rola                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `README.md`                         | Wizytówka projektu: status, funkcje, uruchomienie, testy, wdrożenie.                                         |
| `AGENTS.md`                         | Wskazówki dla agentów programujących (Next.js tej wersji różni się od znanej; czytać dokumentację w `node_modules`). |
| `ARCHITECTURE.md`                   | Architektura: warstwy, przepływ danych, konwencje, środowiska.                                               |
| `DATABASE_SCHEMA.md`                | Model danych: tabele, funkcje, widoki, wyzwalacze, kody błędów.                                              |
| `SECURITY.md`                       | Model bezpieczeństwa: role, RLS, funkcje, ryzyka.                                                            |
| `IMPLEMENTATION_PLAN.md`            | Plan etapów, tabela decyzji D1–D40, stan prac.                                                               |
| `IMPLEMENTATION_LOG.md`             | Dziennik wdrożenia: co zrobiono w każdym etapie i jak sprawdzono.                                            |
| `TEST_REPORT.md`                    | Raport testów: wyniki etapów, scenariusze T1–T29, kopie i odtworzenia.                                       |
| `SERVICEDESK_ROADMAP.md`            | Mapa drogowa produktu (wersja 1.1).                                                                          |
| `SERVICEDESK_SPEC_ADDENDUM.md`      | Rozszerzenie specyfikacji (D28–D39): konta, SLA, komunikaty, notatki.                                        |
| `SERVICE_DESK_EXTENSIONS_PLAN.md`   | Plan rozszerzenia E1a–E9 z kryteriami odbioru.                                                               |
| `SERVICE_DESK_EXTENSIONS_AUDIT.md`  | Audyt kodu i migracji przed rozszerzeniem.                                                                   |
| `AUDIT_REPORT.md`                   | Audyt środowiska początkowego (dysk, GitHub, Vercel, Supabase).                                              |
| `package.json`, `package-lock.json` | Zależności i skrypty npm (`dev`, `build`, `lint`, `test`, `test:integration`, `test:e2e`, `db:*`).           |
| `next.config.ts`                    | Konfiguracja Next.js, w tym przekierowania dawnych adresów na nowe ekrany.                                   |
| `src/proxy.ts`                      | Strażnik żądań (zastępuje dawne middleware): odświeża sesję i przekierowuje niezalogowanych.                 |
| `tsconfig.json`                     | Ustawienia TypeScript (tryb ścisły, alias `@/` dla `src/`).                                                  |
| `eslint.config.mjs`                 | Reguły lintowania.                                                                                           |
| `.prettierrc.json`, `.prettierignore` | Formatowanie kodu i dokumentów.                                                                            |
| `components.json`                   | Konfiguracja generatora komponentów shadcn.                                                                  |
| `vitest.config.mts`                 | Testy jednostkowe.                                                                                           |
| `vitest.integration.config.mts`     | Testy integracyjne (wymagają lokalnej bazy).                                                                 |
| `playwright.config.ts`              | Testy E2E (zbudowana aplikacja na porcie 3100, lista specyfikacji w `testMatch`).                            |
| `vercel.json`                       | Ustawienie frameworka dla wdrożenia na Vercel.                                                               |
| `.env.example`                      | Wzór zmiennych środowiskowych (bez sekretów). Prawdziwe wartości w `.env.local` (poza repozytorium).         |
| `.gitignore`                        | Wyklucza m.in. `.env*`, `.next`, `node_modules`, wyniki testów i logi.                                       |

## 2. `src/app`: strony i trasy

Katalogi w nawiasach (`(app)`) grupują trasy bez wpływu na adres. Wszystkie trasy w `(app)` wymagają zalogowanego konta z rolą.

| Ścieżka                                  | Adres                    | Opis                                                                                  |
| ---------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------- |
| `layout.tsx`, `globals.css`              | wszystkie                | Główny układ, czcionki, tokeny kolorów i style (w tym wydruk A4).                     |
| `logowanie/page.tsx`                     | `/logowanie`             | Formularz logowania.                                                                  |
| `rejestracja/page.tsx`                   | `/rejestracja`           | Samodzielna rejestracja konta (rolę nadaje admin).                                    |
| `not-found.tsx`, `icon.svg`, `apple-icon.png` | —                   | Strona 404 i ikony.                                                                   |
| `(app)/layout.tsx`, `error.tsx`          | —                        | Powłoka aplikacji i strona błędu.                                                     |
| `(app)/page.tsx`                         | `/`                      | **Dziś**: liczniki, „Wymaga reakcji”, „W toku”, odnośnik do statystyk.                |
| `(app)/zlecenia/page.tsx`                | `/zlecenia`              | Lista zleceń: widoki, tryby, filtry, wyszukiwanie.                                    |
| `(app)/zlecenia/nowe/page.tsx`           | `/zlecenia/nowe`         | Przyjęcie zlecenia w czterech krokach.                                                |
| `(app)/zlecenia/[id]/page.tsx`           | `/zlecenia/{id}`         | Ekran zlecenia: nagłówek, etapy, podsumowanie, Przebieg, kolumna boczna.              |
| `(app)/zlecenia/statystyki/page.tsx`     | `/zlecenia/statystyki`   | Statystyki SLA, czasu pracy i techników.                                              |
| `(app)/zlecenia/usuniete/page.tsx`       | `/zlecenia/usuniete`     | Lista usuniętych zleceń (admin) z przywracaniem.                                      |
| `(app)/klienci/page.tsx`                 | `/klienci`               | Lista i wyszukiwanie klientów.                                                        |
| `(app)/klienci/nowy/page.tsx`            | `/klienci/nowy`          | Nowy klient.                                                                          |
| `(app)/klienci/[id]/page.tsx`            | `/klienci/{id}`          | Karta klienta, jego zlecenia, historia zmian, anonimizacja.                           |
| `(app)/dokumenty/[id]/page.tsx`          | `/dokumenty/{id}`        | Kartka A4 dokumentu do wydruku.                                                       |
| `(app)/ustawienia/page.tsx`              | `/ustawienia`            | Pracownicy, konta, usługi, szablony, limity SLA.                                      |

## 3. `src/components` i `src/lib`: wspólne elementy

| Plik                              | Rola                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `components/app-shell.tsx`        | Powłoka: pasek boczny, wyszukiwarka, treść.                                              |
| `components/sidebar-nav.tsx`      | Menu (Dziś, Zlecenia, Klienci, Ustawienia); na telefonie pozycje pod „Więcej”.           |
| `components/global-search.tsx`    | Wyszukiwarka zleceń z podpowiedziami.                                                    |
| `components/brand-logo.tsx`       | Logo „C” z nazwą (kolory z tokenów).                                                     |
| `components/details.tsx`          | Zwijane sekcje używane w kolumnie bocznej.                                               |
| `components/module-placeholder.tsx` | Zaślepka sekcji w budowie.                                                             |
| `components/ui/button.tsx`        | Przycisk (shadcn, Base UI).                                                              |
| `assets/logo-logowanie.svg`       | Logo ekranu logowania.                                                                   |
| `lib/auth/roles.ts`, `is-admin.ts`| Rozpoznanie roli wyłącznie z `app_metadata`.                                             |
| `lib/auth/require-staff.ts`, `require-admin.ts` | Strażnicy dla odczytów i akcji serwerowych (każdy chroniony odczyt je wywołuje). |
| `lib/supabase/server.ts`          | Klient Supabase po stronie serwera (z ciasteczkami sesji).                               |
| `lib/supabase/env.ts`             | Odczyt i walidacja zmiennych środowiskowych.                                             |
| `lib/navigation.ts`               | Pozycje menu, aktywna pozycja, cel powrotu z ekranu zlecenia.                            |
| `lib/field.ts`, `optional-text.ts`| Pomocnicze: odczyt pola formularza, puste pole jako `null`.                              |
| `lib/log-error.ts`                | Zapis błędów w dzienniku serwera bez danych osobowych.                                   |
| `lib/utils.ts`                    | `cn` do łączenia klas CSS.                                                               |

## 4. `src/modules`: logika według obszarów

### `auth/`: logowanie i rejestracja

`actions.ts` (logowanie, wylogowanie, rejestracja), `login-form.tsx`, `register-form.tsx`, `register-schema.ts` (sam adres i hasło ≥ 12 znaków).

### `customers/`: klienci

`actions.ts` (utworzenie, zmiana, anonimizacja), `queries.ts` (lista, karta, szukanie po telefonie, historia zmian), `schema.ts` (D20: jedna z danych), `phone.ts` (normalizacja numeru), `search.ts` (bezpieczne wyszukiwanie tekstowe), `display-name.ts` (nazwa na listach), `changes.ts` i `change-list.tsx` (historia zmienionych pól bez wartości), `customer-form.tsx`, `anonymize-dialog.tsx` (D17).

### `devices/`: urządzenia

`options.ts` (typy, polityka danych, uszkodzenia, akcesoria, pola zależne od typu), `schema.ts` (walidacja według typu), `describe.ts` i `title.ts` (opisy do ekranów i dokumentów), `device-editor.tsx` i `actions.ts` (poprawa danych urządzenia w zleceniu).

### `intake/`: przyjęcie zlecenia

`intake-form.tsx` (całość w jednym formularzu), `steps.ts`, `step-device.tsx`, `step-service.tsx`, `customer-picker.tsx` (wyszukiwanie klienta w trakcie pisania), `parts.ts`, `parts-list.tsx`, `describe-part.ts` (lista części i suma, D19), `toggles.tsx`, `schema.ts`, `actions.ts` (sprawdzenie, utworzenie zlecenia z kluczem idempotencji, szukanie klientów).

### `orders/`: zlecenia

- **Stan i reguły:** `status.ts` (statusy, przejścia, podpowiedzi), `stage.ts` (etapy i dostępne działania), `timeline.ts` (oś zdarzeń), `feed.ts` (filtry Przebiegu), `summary.ts` (podsumowanie realizacji), `views.ts`, `filters.ts`, `search.ts`.
- **Odczyty i zapisy:** `queries.ts` (pełne zlecenie), `list.ts` (lista i liczniki), `actions.ts` (zmiana statusu, technika, usunięcie, przywrócenie, edycja terminu i priorytetu), `schema.ts`.
- **Ekran zlecenia:** `order-header.tsx`, `step-bar.tsx`, `order-actions.tsx`, `entry-panel.tsx`, `order-side.tsx`, `order-summary.tsx`, `feed-view.tsx`, `feed-moment.ts`, `fault-text.tsx`, `details-editor.tsx`, `status-dialog.tsx`, `order-forms.tsx`, `add-entry.tsx`, `delete-dialog.tsx`, `deleted-banner.tsx`, `status-badge.tsx`, `back-link.tsx`, `legacy-tab.ts` (stare `?zakladka=`).
- **Listy:** `order-list.tsx`, `filter-bar.tsx`, `technician-board.tsx`, `activity.tsx`, `menu-styles.ts`.

### `diagnostics/`: raporty diagnostyczne

`report-form.tsx`, `actions.ts`, `queries.ts`, `schema.ts` (D21), `results.ts` (wyniki i opisy do ekranu).

### `work-logs/`: dziennik pracy i stoper

`log-form.tsx`, `actions.ts`, `schema.ts`, `activities.ts` (czynności i `currentLogs` dla korekt), `queries.ts` (wpisy i sesje), `stopwatch.tsx` (stoper), `timer.ts` (odczyt otwartego pomiaru, formatowanie), `timer-actions.ts` (start, pauza, zakończenie, odrzucenie), `sessions.ts` (sesje, odcinki, czas techników).

### `notes/`: notatki punktowe

`note-box.tsx`, `actions.ts` (dodanie i wycofanie), `points.ts` (aktywne punkty i szkic notatki).

### `messages/`: komunikaty dla klienta

`customer-section.tsx`, `actions.ts` (szkic, publikacja, wycofanie), `messages.ts` (stany, domyślne teksty statusów).

### `templates/`: szablony tekstów

`template-picker.tsx` (wstawianie), `template-settings.tsx` (zarządzanie), `actions.ts`, `queries.ts`, `templates.ts` (kategorie, widoczność).

### `documents/`: dokumenty, kontrola, wydanie

`describe.ts` (budowa treści z zapisanej kopii danych), `sheet.tsx` (kartka A4), `print-picker.tsx` i `print.ts` (wybór treści wydruku), `release-forms.tsx` (kontrola jakości i wydanie), `issue-button.tsx`, `print-button.tsx`, `document-list.tsx`, `queries.ts`, `schema.ts`, `actions.ts`.

### `sla/` i `stats/`

`sla/sla.ts` (typy, znacznik SLA, formatowanie), `queries.ts` (odporne na brak migracji), `sla-settings.tsx` i `actions.ts` (limity). `stats/stats.ts` (okresy, typy, grupowanie), `queries.ts` (wywołanie funkcji bazy).

### `employees/` i `services/`

`employees`: `actions.ts` (dodanie, zmiana, powiązanie konta), `employee-forms.tsx`, `queries.ts`. `services`: `actions.ts` (włączanie i wyłączanie), `service-row.tsx`, `queries.ts`.

## 5. `supabase`: baza danych

`config.toml` to ustawienia lokalnego stosu (porty 55321–55322). `migrations/` zawiera 25 migracji w kolejności zastosowania:

| Migracja                         | Zawartość                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| `…_initial_schema`               | Klienci, pracownicy, katalog usług, audyt, numeracja, podstawowe funkcje.          |
| `…_employees_rules`              | Reguły pracowników i aktywności.                                                   |
| `…_devices_services`             | Urządzenia, akcesoria, usługi.                                                     |
| `…_orders`                       | Zlecenia, części, historia statusów, przypisania, `create_service_order`.          |
| `…_order_priority`               | Priorytet i termin, przeterminowanie.                                              |
| `…_workflow`                     | Przejścia statusów, zmiana statusu, przypisanie technika.                          |
| `…_documents`                    | Dokumenty z zapisaną kopią danych, kontrola jakości, wydania.                      |
| `…_diagnostics`                  | Raporty diagnostyczne.                                                             |
| `…_work_logs`                    | Dziennik pracy z korektami.                                                        |
| `…_work_timers`                  | Stoper (pierwsza wersja).                                                          |
| `…_audit_history`                | Historia zmian klienta i widok oś czasu.                                           |
| `…_audit_values`                 | Stare i nowe wartości w audycie dla danych nieosobowych (D35).                     |
| `…_roles`                        | Role `admin` i `employee` z `app_metadata`, RLS według ról.                        |
| `…_order_note_points`            | Notatki punktowe.                                                                  |
| `…_note_print`                   | Punkty notatek na wydruku wydania.                                                 |
| `…_account_approval`             | Zatwierdzanie kont przez admina.                                                   |
| `…_customer_messages`            | Komunikaty dla klienta.                                                            |
| `…_customer_messages_corrections`| Poprawki komunikatów.                                                              |
| `…_templates`                    | Szablony tekstów.                                                                  |
| `…_order_deletion`               | Usuwanie logiczne i przywracanie.                                                  |
| `…_release_performer`            | Wykonawca wydania (D34).                                                           |
| `…_customer_anonymization`       | Anonimizacja klienta (D17).                                                        |
| `…_sla`                          | Pauzy SLA, limity, widok `order_times`.                                            |
| `…_timer_sessions`               | Sesje stopera z odcinkami, jeden pomiar na technika (D30, D31).                    |
| `…_statistics`                   | Funkcje `stats_orders` i `stats_technicians`.                                      |

`tests/` zawiera 27 plików pgTAP. Tabela poniżej grupuje je tematycznie:

| Plik(i)                                                                                       | Co sprawdza                                                          |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `schema`, `security`, `structure-security`, `roles`, `accounts`, `employees`                  | Schemat, RLS, uprawnienia, role, konta, pracownicy.                  |
| `orders`, `priority`, `workflow`, `devices`                                                   | Przyjęcie, priorytety, statusy, przypisania, urządzenia.             |
| `diagnostics`, `work-logs`, `timers`, `timer-sessions`, `note-points`, `note-print`           | Diagnozy, dziennik, stoper i sesje, notatki.                         |
| `documents`, `release-performer`, `customer-messages`, `templates`                            | Dokumenty, wydanie, komunikaty, szablony.                            |
| `audit-history`, `audit-values`, `history-time`                                               | Audyt i oś czasu.                                                    |
| `order-deletion`, `customer-anonymization`, `sla`, `statistics`                               | Usuwanie, anonimizacja, SLA, statystyki.                             |

## 6. `tests` i `e2e`: testy

- **`tests/unit/`** (27 plików, Vitest): czysta logika, np. `orders.test.ts` (statusy), `timer.test.ts`, `sla.test.ts`, `stats.test.ts`, `summary.test.ts`, `feed.test.ts`, `intake.test.ts`, `documents.test.ts`.
- **`tests/integration/`** (8 plików): API przez RLS i funkcje na lokalnej bazie; `helpers.ts` loguje konta testowe, `data-api.test.ts` sprawdza dostępność tabel i brak dostępu `anon`.
- **`tests/fixtures/`**: dane lokalnych kont testowych (generowane przez `scripts/local-test-users.mjs`, poza repozytorium).
- **`e2e/`** (24 specyfikacje Playwright): `auth.setup.ts` loguje i zapisuje sesję, `helpers.ts` i `order-form.ts` to wspólne pomocniki; specyfikacje odpowiadają ekranom: `intake`, `orders`, `order-screen`, `orders-views`, `workflow`, `diagnostics`, `work-logs`, `timer`, `sessions`, `notes`, `messages`, `templates`, `documents`, `history`, `sla`, `stats`, `deletion`, `anonymization`, `customers`, `employees`, `roles`, `auth`, `layout` (układ mobilny).

## 7. `scripts`: narzędzia operacyjne

| Skrypt                                  | Rola                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------- |
| `local-test-users.mjs`                  | Tworzy lokalne konta testowe (admin, pracownicy, konto bez roli).                            |
| `db-backup.sh`                          | Kopia lokalnej bazy.                                                                         |
| `db-restore-check.sh`                   | Odtwarza kopię na pustej bazie i porównuje (z filtrami różnic niebędących błędem).          |
| `db-restore-prepare.sql`, `db-state.sql`| Pomocnicze zapytania do odtworzenia i opisu stanu bazy.                                      |
| `cloud-backup.sh`                       | Kopia bazy w chmurze (hasło wpisuje właściciel).                                             |
| `cloud-db-push.sh`                      | Wdrożenie migracji do chmury (uruchamiać przez `bash`, za zgodą właściciela).                |
| `cloud-db-check.sql`                    | Kontrola stanu bazy w chmurze (liczba migracji, RLS, uprawnienia `anon`).                    |
| `cloud-url.sh`                          | Składa adres połączenia z bazą chmurową bez zapisywania hasła.                               |
| `check-bundle.mjs`                      | Sprawdza, że do przeglądarki nie trafiają sekrety i moduły serwerowe.                        |

## 8. `.github`, `docs` i dokumenty projektu

- **`.github/workflows/ci.yml`**: CI na GitHub Actions: instalacja, lint, typy, testy jednostkowe, budowa, baza lokalna, pgTAP, testy integracyjne i E2E.
- **`docs/FUNKCJE.md`, `docs/DECYZJE.md`, `docs/PLIKI.md`**: ten zestaw dokumentacji.
- **`docs/SERVICEDESK_PROMPT.md`, `docs/SERVICEDESK_ROADMAP_v1.0.md`**: oryginalny prompt i pierwsza wersja mapy drogowej (zachowane jako źródło).
- **`docs/superpowers/plans/`**: plany wykonawcze poszczególnych etapów (P0.x, E1, U1–U4), napisane przed wdrożeniem.
- **`docs/superpowers/specs/`**: projekt przebudowy UX, mapa nowych ekranów i makiety.

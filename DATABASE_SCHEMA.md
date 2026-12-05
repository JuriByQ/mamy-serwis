# Schemat bazy

Stan po P0.8 (lokalnie). Źródło prawdy: `supabase/migrations/`.

## Tabele

| Tabela | Zawartość | Najważniejsze ograniczenia |
|---|---|---|
| `customers` | klienci | wymagane nazwisko i telefon; `phone_normalized` to 3–15 cyfr, **nieunikalny** |
| `employees` | pracownicy; startowo Wiktor, Łukasz, Kuba, Mateusz | nazwa unikalna bez względu na wielkość liter, `is_active` zamiast usuwania |
| `service_orders` | zlecenia | unikalne `order_number` (format `serwis234628/RRRR/MM/00001`) i `idempotency_key`; numer, dane utworzenia i przyjęcia niezmienne; `priority` domyślnie `normal`, `due_date` opcjonalny (D13) |
| `devices` | urządzenie zlecenia | jedno na zlecenie; `data_policy` wymagane, bez wartości domyślnej; `damage` i `accessories` tylko z listy typu (D14), do tego pola „inne”; brak pola na hasło lub PIN |
| `service_catalog` | katalog usług: `repair`, `upgrade`, `pc_build`, `data_recovery` | unikalny `code`; nieaktywnej usługi nie można dodać do zlecenia |
| `order_parts` | części przy składaniu komputera (D19) | ilość 1–999, cena `numeric(10,2)` nieujemna lub pusta, pozycja unikalna w zleceniu |
| `order_services` | usługi zlecenia | opis wymagany, usługa raz na zlecenie |
| `monthly_counters` | licznik numeracji | klucz (rok, miesiąc) |
| `order_status_history` | historia statusów | anulowanie wymaga uzasadnienia; tylko dopisywanie |
| `order_assignments` | przypisania techników | najwyżej jedno aktywne; wpis można tylko raz zamknąć |
| `audit_logs` | audyt | tylko dopisywanie |
| `diagnostics` | diagnostyka | tylko dopisywanie; korekta to nowy wpis z `corrects_id` |
| `work_logs` | wykonane prace | jak wyżej; `minutes` dodatnie albo puste |
| `documents` | snapshoty dokumentów | wersja unikalna dla zlecenia i typu; tylko dopisywanie |

Zatwierdzone `quality_checks` i `order_releases` dojdą osobną migracją w P0.10, po potwierdzeniu pól (D6, D7). Priorytet i termin (D13) oraz checklista i akcesoria (D14) też jeszcze nie mają kolumn.

## Typy ENUM

| Typ | Wartości |
|---|---|
| `order_status` | `received`, `waiting_diagnostics`, `diagnostics`, `waiting_customer`, `waiting_parts`, `in_progress`, `quality_check`, `ready_for_pickup`, `completed`, `cancelled`, `uneconomical` |
| `device_type` | `laptop`, `desktop`, `gpu`, `smartphone` |
| `data_policy` | `preserve`, `erase_allowed`, `not_applicable` (D1) |
| `diagnostic_result` | `repairable`, `not_repairable`, `no_fault_found`, `data_recovery_required`, `further_diagnostics_required` |
| `work_activity` | `diagnostics`, `repair`, `part_replacement`, `testing`, `os_installation`, `configuration`, `data_recovery`, `other` |
| `document_type` | `intake`, `release` |
| `part_category` | `cpu`, `gpu`, `motherboard`, `ram`, `psu`, `disk`, `case`, `cooling`, `other` |
| `part_supplier` | `client`, `shop` |
| `order_priority` | `normal`, `high`, `urgent` |

## Dostęp przez Data API

| Rola | Odczyt | Dodawanie i edycja | Usuwanie |
|---|---|---|---|
| `anon` | brak | brak | brak |
| `authenticated` bez roli admina | zero wierszy | brak | brak |
| `authenticated` z `app_metadata.role = "admin"` | wszystkie tabele | `customers`, `employees`, `service_catalog` | brak |

Zapisy do pozostałych tabel idą przez funkcje PostgreSQL; kolejne dojdą w swoich etapach. Nowe tabele i funkcje tworzone przez `postgres` nie dostają domyślnie uprawnień dla `anon` ani `authenticated`; każdy `grant` trzeba dodać jawnie.

## Funkcje dostępne przez Data API

Obie są `security definer` z pustym `search_path`, sprawdzają `auth.uid()` i rolę admina, a `execute` ma tylko `authenticated`.

| Funkcja | Działanie |
|---|---|
| `create_service_order(p_idempotency_key uuid, p_payload jsonb)` → `order_id`, `order_number` | w jednej transakcji: klient (istniejący lub nowy), numer, zlecenie, urządzenie, usługi, historia, przypisanie, części; audyt robią wyzwalacze |
| `assign_technician(p_order_id uuid, p_employee_id uuid)` → `boolean` | D4: ten sam technik nic nie zmienia (`false`), zmiana zamyka stary wpis i otwiera nowy, `null` zdejmuje przypisanie |

`p_payload`: `customer_id` albo `customer`, `received_by`, `technician`, `fault_description`, `priority`, `due_date`, `device` (kolumny `devices`), `services` (`code`, `description`), `parts`. W bazie zostaje tylko skrót SHA-256 treści.

Błędy: `42501` brak uprawnień, `SD001` klucz użyty z inną treścią, `SD002` błędne dane; naruszenia ograniczeń zwracają standardowe kody PostgreSQL. Cała próba jest wtedy wycofana.

Numer: `private.next_order_number()` zwiększa `monthly_counters` jednym `insert … on conflict`, według `Europe/Warsaw`.

## Schemat `private` (poza Data API)

| Funkcja | Rola |
|---|---|
| `is_admin()` | sprawdza rolę w tokenie; jedyna wykonywalna dla `authenticated` |
| `reject_change()` | blokuje `update`, `delete`, `truncate` tabel historycznych |
| `guard_assignment()`, `guard_order()`, `touch_updated_at()` | niezmienność przypisań i numeru, `updated_at` |
| `require_active_employee()` | D3: nieaktywnego pracownika nie można wskazać w nowym zleceniu, przypisaniu, diagnostyce ani pracy; stare wpisy zostają |
| `next_order_number(timestamptz)` | numer z licznika miesięcznego; bez `execute` dla ról API |
| `require_active_service()` | blokuje nieaktywną usługę w `order_services` |
| `write_audit()` | `security definer`, pusty `search_path`; zapisuje autora, akcję, tabelę, identyfikator i **nazwy** zmienionych kolumn, nigdy wartości |

## Do domknięcia w etapach z zapisem

- kontrola przejść statusów (P0.9);
- `corrects_id` ma wskazywać wpis tego samego zlecenia;
- czy wolno zmieniać technika po zamknięciu zlecenia (dziś funkcja tego nie blokuje, P0.9);
- pola urządzenia spoza typu odrzuca schemat aplikacji, nie baza;
- prywatny bucket Storage dla dokumentów, jeśli będzie potrzebny (D9).

## Sprawdzanie

`npm run test:db` (pgTAP, 92 asercje) i `npm run test:integration`. Zmiany schematu tylko nową migracją: `supabase migration new <nazwa> < /dev/null`, potem `supabase migration up`.

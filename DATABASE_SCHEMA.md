# Schemat bazy

Stan po E9 (25 migracji, lokalnie i w chmurze). Źródło prawdy: `supabase/migrations/`.

## Tabele

| Tabela | Zawartość | Najważniejsze ograniczenia |
|---|---|---|
| `customers` | klienci | wymagane co najmniej jedno z: imię, nazwisko, telefon, e-mail (D20); `phone_normalized` istnieje razem z `phone`, 3–15 cyfr, **nieunikalny** |
| `order_note_points` | punkty notatek serwisu przy czynnościach zlecenia (E2a); tylko dopisywanie i jednorazowe wycofanie, klucz idempotencji, audyt `note_point_added`/`note_point_withdrawn` | treść 1–300 znaków, wybrane punkty trafiają do migawki wydruku |
| `order_customer_messages` | komunikaty dla klienta (E2b): szkic, publikacja, wycofanie; poprawka to nowy wiersz (`corrects_id`), jedna aktywna poprawka naraz; audyt `customer_message_added/published/withdrawn` | treść 1–600 znaków, tylko opublikowane i niewycofane wybiera się na wydruk |
| `template_categories`, `templates` | szablony tekstów (E3): pięć kategorii (czynności serwisowe, diagnostyka, komunikaty dla klienta, notatki wewnętrzne, zalecenia); szablon ma nazwę 1–80, treść 1–1000, widoczność `visibility` (`internal`/`public`), `is_active`, autora i daty; zapis tylko `save_template` i `set_template_active`, bez usuwania; audyt `template_created/changed/active_changed` | nazwa unikalna w kategorii bez względu na wielkość liter; komunikaty dla klienta zawsze `public`, notatki wewnętrzne zawsze `internal` (wyzwalacz) |
| `service_orders` (E4) | do zlecenia dochodzą `deleted_at`, `deleted_by`, `deletion_reason` (1–500 znaków, razem albo wcale), `restored_at`; usunięcie i przywrócenie wyłącznie `delete_order` i `restore_order` (tylko admin); `order_list` pomija usunięte, `deleted_order_list` je pokazuje adminowi; fizyczne `DELETE` i `TRUNCATE` zablokowane; usunięte zlecenie jest zamrożone (wyzwalacze `a_reject_deleted`, błąd `SD006`); audyt `order_deleted`/`order_restored` | trwający pomiar czasu blokuje usunięcie (`SD005`) |
| `order_sla_pauses` | pauzy SLA (E5, D28): powód `waiting_customer`/`waiting_parts`, `paused_at`, `resumed_at`, kto zaczął i kto wznowił; uzupełniane wyzwalaczem `track_sla_pause` na `order_status_history`; backfill z historii w migracji | jedna otwarta pauza na zlecenie (unikalny indeks), zmiana tylko zamknięcia, bez usuwania |
| `work_timer_segments` | odcinki pracy sesji (E6, D30): `timer_id`, `employee_id`, `started_at`, `ended_at`, `source` (`timer` albo `historical` dla czasu sprzed zapisu odcinków); uzupełnienie z istniejących timerów w migracji | jeden trwający odcinek na pracownika i na sesję (unikalne indeksy częściowe), zmiana tylko zamknięcia, odczyt: pracownicy |
| `stats_orders(od, do)`, `stats_technicians(od, do)` (funkcje) | statystyki E8: zlecenia przyjęte w okresie według priorytetu (SLA, nakład, czas kalendarzowy osobno, przekroczenia tylko przy ustalonym limicie) i praca techników (czas z dziennika, zlecenia, sesje bez odrzuconych); tylko odczyt | `security invoker`, czyli zasady odczytu zleceń i dziennika; bez usuniętych zleceń; wykonanie tylko `authenticated` |
| `sla_limits` | limity SLA w godzinach dla `normal`, `high`, `urgent` (E5); początkowo bez wartości | 1–8760 albo brak; zmiana tylko `set_sla_limit` (admin); odczyt: każdy pracownik |
| `order_times` (widok) | trzy czasy zlecenia osobno: kalendarzowy, pracy (dziennik) i SLA bez pauz, plus limit i przekroczenie (puste bez limitu) | `security_invoker`, czyli zasady odczytu zleceń |
| `order_deletions` | historia usunięć z powodem, także po przywróceniu (E4); odczyt tylko admin, bez zmian poza jednorazowym przywróceniem | powód 1–500 znaków |
| `employees` | pracownicy; startowo Wiktor, Łukasz, Kuba, Mateusz; `user_id` wiąże konto (unikalne, opcjonalne) | nazwa unikalna bez względu na wielkość liter, `is_active` zamiast usuwania |
| `service_orders` | zlecenia | unikalne `order_number` (format `serwis234628/RRRR/MM/00001`) i `idempotency_key`; numer, dane utworzenia i przyjęcia niezmienne; `priority` domyślnie `normal`, `due_date` opcjonalny (D13) |
| `devices` | urządzenie zlecenia | jedno na zlecenie; `data_policy` wymagane, bez wartości domyślnej; `damage` i `accessories` tylko z listy typu (D14), do tego pola „inne”; brak pola na hasło lub PIN |
| `service_catalog` | katalog usług: `repair`, `upgrade`, `pc_build`, `data_recovery` | unikalny `code`; nieaktywnej usługi nie można dodać do zlecenia |
| `order_parts` | części przy składaniu komputera (D19) | ilość 1–999, cena `numeric(10,2)` nieujemna lub pusta, pozycja unikalna w zleceniu |
| `order_services` | usługi zlecenia | opis wymagany, usługa raz na zlecenie |
| `monthly_counters` | licznik numeracji | klucz (rok, miesiąc) |
| `order_status_history` | historia statusów | anulowanie wymaga uzasadnienia; tylko dopisywanie |
| `order_assignments` | przypisania techników | najwyżej jedno aktywne; wpis można tylko raz zamknąć |
| `audit_logs` | audyt: autor, akcja, nazwane zdarzenia (`events`), nazwy zmienionych kolumn i wartości danych nieosobowych (D35) | tylko dopisywanie |
| `customer_history` | stare i nowe wartości danych klienta (D35) | jedyna zmiana to anonimizacja; bez usuwania |
| `diagnostics` | diagnostyka | technik i wynik wymagane, opisy mogą być puste (D21); tylko dopisywanie; korekta to nowy wpis z `corrects_id` |
| `work_logs` | wykonane prace | pracownik, rodzaj i notatka wymagane, `minutes` dodatnie albo puste (D23); tylko dopisywanie; korekta to nowy wpis z `corrects_id` |
| `work_timers` | pomiary stoperem (D25) | jeden otwarty na zlecenie i czynność; zmierzone sekundy; zamknięty z wpisem dziennika albo odrzucony, potem niezmienny; bez usuwania |
| `documents` | snapshoty dokumentów | wersja unikalna dla zlecenia i typu; tylko dopisywanie |
| `quality_checks` | kontrole jakości (D6) | cztery punkty, `passed` liczone przez bazę; tylko dopisywanie |
| `order_releases` | wydanie lub zwrot (D7) | jedno na zlecenie; odbierający wymagany; tylko dopisywanie |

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
| `authenticated` bez roli admina lub pracownika | zero wierszy | brak | brak |
| `authenticated` z `app_metadata.role = "employee"` | wszystkie tabele poza `audit_logs` i `customer_history` | `customers` | brak |
| `authenticated` z `app_metadata.role = "admin"` | wszystkie tabele | `customers`, `employees`, `service_catalog` | brak |

Zapisy do pozostałych tabel idą przez funkcje PostgreSQL; kolejne dojdą w swoich etapach. Nowe tabele i funkcje tworzone przez `postgres` nie dostają domyślnie uprawnień dla `anon` ani `authenticated`; każdy `grant` trzeba dodać jawnie.

## Funkcje dostępne przez Data API

Funkcje zapisujące są `security definer` z pustym `search_path`, sprawdzają `auth.uid()` i rolę admina lub pracownika (`is_staff()`), a `execute` ma tylko `authenticated`.

| Funkcja | Działanie |
|---|---|
| `create_service_order(p_idempotency_key uuid, p_payload jsonb)` → `order_id`, `order_number` | w jednej transakcji: klient (istniejący lub nowy), numer, zlecenie, urządzenie, usługi, historia, przypisanie, części i dokument przyjęcia; audyt robią wyzwalacze |
| `list_accounts()` → `user_id, email, role, confirmed, employee_id` | tylko administrator; konta do wyboru w Ustawieniach (także samodzielnie zarejestrowane, bez roli) |
| `assign_employee_account(p_employee_id uuid, p_user_id uuid)` | tylko administrator; wiąże konto z aktywnym profilem bez konta, wymaga potwierdzonego adresu, nadaje rolę `employee` kontu bez roli (inne role bez zmian), audyt `account_linked` bez adresu e-mail |
| `add_note_point(p_order_id uuid, p_activity work_activity, p_body text, p_key uuid)` → `uuid` | punkt notatki do czynności; idempotentny po kluczu; zlecenie zamknięte odrzucone (SD002) |
| `withdraw_note_point(p_point_id uuid)` | jednorazowe wycofanie punktu notatki (historia nie jest kasowana) |
| `add_customer_message(p_order_id, p_body, p_corrects_id, p_key)` → `uuid` | szkic lub poprawka; idempotentny po kluczu; zamknięte zlecenie odrzucone (SD002) |
| `publish_customer_message(p_id)` / `withdraw_customer_message(p_id)` | publikacja (wycofuje poprzednią opublikowaną wersję) i wycofanie z historią |
| `record_quality_check(p_order_id uuid, p_payload jsonb)` → `order_status` | tylko w `quality_check`; zaliczona daje `ready_for_pickup`, niezaliczona `in_progress` |
| `release_order(p_order_id uuid, p_payload jsonb)` → id dokumentu | z `ready_for_pickup` zapisuje wydanie i `completed`; z `cancelled` i `uneconomical` zapisuje zwrot bez zmiany statusu (D11); od razu wystawia dokument wydania |
| `record_diagnostic(p_order_id uuid, p_payload jsonb)` → id raportu | tylko w otwartym zleceniu (D22); korekta wyłącznie ostatniego raportu; nie zmienia statusu |
| `record_work_log(p_order_id uuid, p_payload jsonb)` → id wpisu | tylko w otwartym zleceniu; korekta wyłącznie aktualnej wersji wpisu z tego zlecenia |
| `start_timer(p_order_id uuid, p_activity work_activity, p_employee_id uuid)` → id pomiaru | nowy pomiar albo wznowienie; ponowne wywołanie nic nie zmienia |
| `pause_timer(p_timer_id uuid)` | dolicza czas od włączenia (zegar bazy) |
| `finish_timer(p_timer_id uuid, p_payload jsonb)` → id wpisu | zatrzymuje, tworzy wpis dziennika (`employee_id`, `description`, opcjonalnie poprawione `minutes`) i zamyka pomiar |
| `discard_timer(p_timer_id uuid)` | zamyka pomiar bez wpisu |
| `issue_document(p_order_id uuid, p_type document_type, p_print jsonb default null)` → id dokumentu | nowa wersja dokumentu z kopią bieżących danych; wydanie wymaga wpisu w `order_releases` i przyjmuje wybór treści `p_print` (D24): `steps` (`id`, `note`, `time`), `diagnostic` (`id`, `findings`, `recommendations`); `release_order` bierze go z `p_payload.print` |
| `assign_technician(p_order_id uuid, p_employee_id uuid)` → `boolean` | D4: ten sam technik nic nie zmienia (`false`), zmiana zamyka stary wpis i otwiera nowy, `null` zdejmuje przypisanie; w zamkniętym zleceniu zmiana kończy się `SD002` (D27) |
| `change_order_status(p_order_id uuid, p_expected_from order_status, p_to order_status, p_reason text)` | blokuje wiersz, sprawdza oczekiwany status i listę przejść, zapisuje historię z autorem; notatka obowiązkowa dla `waiting_customer` i `cancelled` |
| `search_orders(p_text text, p_digits text)` → wiersze `order_list` | `security invoker`; numer zlecenia, imię i nazwisko, e-mail, producent i model, numer seryjny (dosłownie, bez znaków wieloznacznych) oraz cyfry telefonu |

Widok `order_list` (`security_invoker = true`) łączy zlecenie, klienta, urządzenie i technika; odczyt tylko `authenticated`, wiersze filtruje RLS.

### Przejścia statusów

| Z | Do |
|---|---|
| `received` | `waiting_diagnostics`, `cancelled` |
| `waiting_diagnostics` | `diagnostics`, `cancelled` |
| `diagnostics` | `waiting_customer`, `waiting_parts`, `in_progress`, `uneconomical`, `quality_check`¹, `cancelled` |
| `waiting_customer` | `in_progress`, `uneconomical`, `cancelled` |
| `waiting_parts` | `in_progress`, `cancelled` |
| `in_progress` | `waiting_parts`, `waiting_customer`, `quality_check`, `cancelled` |
| `quality_check` | `in_progress`, `ready_for_pickup`², `cancelled` |
| `ready_for_pickup` | `completed`² |

¹ tylko gdy ostatni raport diagnostyczny ma wynik `no_fault_found`. ² tylko przez `record_quality_check` i `release_order`; `change_order_status` je odrzuca (`SD004`).

`p_payload`: `customer_id` albo `customer`, `received_by`, `technician`, `fault_description`, `priority`, `due_date`, `device` (kolumny `devices`), `services` (`code`, `description`), `parts`. W bazie zostaje tylko skrót SHA-256 treści.

Błędy: `42501` brak uprawnień, `SD001` klucz użyty z inną treścią, `SD002` błędne dane lub niedozwolone przejście, `SD003` status zmienił się w międzyczasie, `SD004` krok jeszcze zablokowany, `SD005` zamknięcie zlecenia z otwartym pomiarem (wyzwalacz na `service_orders`); naruszenia ograniczeń zwracają standardowe kody PostgreSQL. Cała próba jest wtedy wycofana.

Numer: `private.next_order_number()` zwiększa `monthly_counters` jednym `insert … on conflict`, według `Europe/Warsaw`.

## Schemat `private` (poza Data API)

| Funkcja | Rola |
|---|---|
| `is_admin()`, `is_staff()` | sprawdzają rolę w tokenie (`admin`; `admin` lub `employee`); jedyne wykonywalne dla `authenticated` |
| `current_employee_id()`, `require_performer(uuid)` | D34: aktywny profil zalogowanego konta; odmowa (`42501`), gdy pracownik wskazuje cudzy profil |
| `reject_change()` | blokuje `update`, `delete`, `truncate` tabel historycznych |
| `guard_assignment()`, `guard_order()`, `touch_updated_at()` | niezmienność przypisań i numeru, `updated_at` |
| `require_active_employee()` | D3: nieaktywnego pracownika nie można wskazać w nowym zleceniu, przypisaniu, diagnostyce ani pracy; stare wpisy zostają |
| `create_service_order_core(uuid, jsonb)` | dotychczasowy zapis zlecenia; wywołuje go tylko publiczne `create_service_order` |
| `document_snapshot(uuid, document_type)` | buduje kopię danych dokumentu; bez `execute` dla ról API |
| `print_selection(uuid, jsonb)` | sprawdza wybór treści i dokłada do kopii tylko zaznaczone pola; bez `execute` dla ról API |
| `next_order_number(timestamptz)` | numer z licznika miesięcznego; bez `execute` dla ról API |
| `require_active_service()` | blokuje nieaktywną usługę w `order_services` |
| `write_audit()` | `security definer`, pusty `search_path`; zapisuje autora, akcję, tabelę, identyfikator, zdarzenia i nazwy zmienionych kolumn; stare i nowe wartości tylko dla kolumn z `audited_values()` |
| `audited_values(text)`, `audit_events(text, text, text[])` | lista kolumn nieosobowych i nazwy zdarzeń; nowa kolumna domyślnie bez wartości |
| `write_customer_history()`, `guard_customer_history()`, `redacted(jsonb)` | historia danych klienta i jej ochrona |
| `anonymize_customer_history(uuid)` | usuwa wartości z historii jednego klienta; tylko właściciel bazy (`select private.anonymize_customer_history('<id>');`) |
| `anonymize_customer(uuid, text)` (public) | D17: tylko admin, powód wymagany, bez otwartych zleceń; czyści kartę, historię, migawki dokumentów i `order_releases.recipient_name`; zdarzenie `customer_anonymized` |
| `scrub_snapshot(jsonb)`, `anon_name()`, `guard_document_anonymization()`, `guard_release_anonymization()`, `reject_anonymized_customer()` | jedyna dozwolona zmiana `documents` i `order_releases` to anonimizacja; zanonimizowana karta jest zamrożona (SD002) |
| `order_history_time()` | wpis historii statusów zawsze ma czas późniejszy niż poprzedni tego zlecenia |

## Kontrola spójności (P0.13)

W SQL Editorze, jako właściciel bazy:

```sql
select order_number, problem from private.consistency_problems;
```

Pusty wynik oznacza, że status zgadza się z historią, technik z aktywnym przypisaniem, zakończone zlecenie ma wydanie i dokument, a zamknięte nie ma otwartego pomiaru. Widok tylko czyta.

## Do domknięcia w etapach z zapisem

- treść i wersja warunków przyjęcia w snapshocie (D8);
- pola urządzenia spoza typu odrzuca schemat aplikacji, nie baza;
- prywatny bucket Storage dla dokumentów, jeśli będzie potrzebny (D9).

## Sprawdzanie

`npm run test:db` (pgTAP, 268 asercji) i `npm run test:integration`. Zmiany schematu tylko nową migracją: `supabase migration new <nazwa> < /dev/null`, potem `supabase migration up`.

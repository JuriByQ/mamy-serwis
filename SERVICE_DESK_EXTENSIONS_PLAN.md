# ServiceDesk 2.0: plan rozszerzeń

**Data:** 2026-12-05. **Status:** kolejność (D39) i projekt techniczny zatwierdzone. 2026-12-06: E1a gotowe lokalnie; migracji w chmurze nie było.

Wymagania i decyzje: `SERVICEDESK_SPEC_ADDENDUM.md`. Stan wyjściowy: `SERVICE_DESK_EXTENSIONS_AUDIT.md`.

## Zasady

- Przed każdym etapem szczegółowy plan w `docs/superpowers/plans/`, testy przed kodem.
- Tylko nowe migracje, addytywne; istniejących plików migracji nie zmieniamy.
- Po etapie aktualizacja `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `IMPLEMENTATION_LOG.md`, `TEST_REPORT.md` i statusu w roadmapie.
- Migracja w chmurze tylko po zgodzie; przed pierwszą migracją rozszerzenia działające CI i sprawdzona kopia z odtworzeniem (D39).
- Funkcje przepisywane w nowych migracjach muszą zachować dotychczasowe reguły (np. D27 w `assign_technician`).

## Etapy

| Etap | Zakres i migracje | Gotowe, gdy | Zależy od |
|---|---|---|---|
| E1 | audyt i plan | te dokumenty | |
| E1a | nazwane zdarzenia w `audit_logs` ze starą i nową wartością dla danych nieosobowych, osobna historia danych klienta (D35), `clock_timestamp()` w historii statusów | testy audytu i anonimizowalnej historii | E1 |
| E1b | role `admin` i `employee`, powiązanie `employees` z kontem, przegląd wszystkich polityk i funkcji, ochrona tras, D34 | macierz uprawnień sprawdzona dla czterech rodzajów dostępu | E1a, potwierdzenie z rozdziału 3 specyfikacji |
| E2 | `visibility`, `order_notes`, `order_customer_messages`, teksty statusów, ekran „informacje dla klienta” z podglądem, D37, kopia dokumentu bez uwag wewnętrznych | testy komunikacji | E1b |
| E3 | `template_categories`, `templates`, wspólny wybierak, zawartość początkowa; podpięcie do E2 | testy szablonów | E1b, E2 |
| E4 | kolumny usunięcia, funkcje usuń i przywróć, filtry, ekran usuniętych, edycja zlecenia i urządzenia z audytem | testy soft delete i audytu | E1a, E1b |
| E5 | `order_sla_pauses` uzupełniane wyzwalaczem na statusie, jedna otwarta pauza na zlecenie, `sla_limits` bez wartości, widok trzech czasów, uzupełnienie pauz z historii | testy SLA | E1a |
| E6 | `work_timers` rozbudowane do sesji, segmenty i zdarzenia, jeden trwający segment na pracownika, osobne sesje techników, ręczny czas i korekty z uzasadnieniem | testy timera, w tym równoczesne starty | E1b |
| E7 | podsumowanie realizacji; oś czasu z P0.13 rozszerzona o SLA, sesje, notatki, komunikaty i usunięcia | przegląd na 1100 i 390 px | E2, E4–E6 |
| E8 | statystyki czasu pracy i SLA, osobno | testy zapytań i E2E | E5, E6 |
| E9 | pełne testy jednostkowe, integracyjne, E2E, bezpieczeństwa; razem z P0.14 | wszystkie krytyczne PASS | E1a–E8 |

## Projekt techniczny (zatwierdzony 2026-12-05)

- **Widoczność:** ENUM zamiast `is_internal`: czytelny i wspólny dla notatek i szablonów.
- **Notatki i komunikaty:** tylko dopisywanie, korekta lub wycofanie to nowy wpis, jak w dzienniku.
- **Pauzy SLA:** wyzwalacz na `service_orders.status` obejmuje zmianę statusu, kontrolę jakości i wydanie. Czasy SLA liczone z pauz, bez kolumn z sumami.
- **Sesje:** rozbudowa `work_timers` zamiast drugiego systemu `work_sessions`. W chmurze tabela jest pusta; lokalne i późniejsze pomiary migracja zachowuje, a dotychczasową sumę sekund traktuje jako jeden odcinek historyczny.
- **Szablony:** wstawiana jest kopia tekstu, bez powiązania; wyłączanie zamiast usuwania.
- **Historia:** widok nad istniejącymi tabelami, bez `ticket_updates`.

Nowe tabele (około ośmiu poza kolumnami i historią klienta) wychodzą poza model 16 tabel z roadmapy.

## Wykonanie E1a

- Migracja `20261206003251_audit_values.sql`, plan `docs/superpowers/plans/2026-12-06-e1a-audit.md`.
- Czas historii statusów: zamiast stałego `clock_timestamp()` wyzwalacz zostawia czas transakcji i używa zegara tylko wtedy, gdy poprzedni wpis jest nie wcześniejszy. Stały zegar przestawiłby w osi czasu „Przyjęcie” pod technika, a dokument wydania nad zmianę statusu.
- Zdarzenia timera, SLA, publikacji i usunięcia dochodzą w E6, E5, E2 i E4.

## Ryzyka

| Ryzyko | Skutek | Reakcja |
|---|---|---|
| Błąd w uprawnieniach po E1b | pracownik widzi lub zmienia za dużo | macierz testów dla każdej tabeli i funkcji |
| Odebranie roli | bezpośredni dostęp do danych do wygaśnięcia tokenu | krótki czas tokenu, opis w `SECURITY.md` |
| Pominięty filtr usuniętych | usunięte zlecenie widoczne lub edytowalne | test każdej listy i funkcji |
| Wartości w niezmiennym audycie | utrudniona anonimizacja | dane osobowe poza `audit_logs` (D35), D17 przed prawdziwymi klientami |
| Treści wewnętrzne w kopiach dokumentów | wyciek przy przyszłym portalu | poprawka w E2; starych kopii nie zmieniamy |
| Migracje na bazie z danymi, bez CI i kopii | utrata danych | warunek z D39 |
| Publiczne repozytorium | wyciek danych | tylko dane testowe, żadnych sekretów |

## Otwarte parametry

- limity SLA dla priorytetów (nie blokują E5);
- przed E4: czy stare wartości opisu usterki, uwag i numeru seryjnego zachowywać w historii możliwej do anonimizacji (dziś audyt zapisuje tylko nazwy tych pól);
- D8, D9, D17.

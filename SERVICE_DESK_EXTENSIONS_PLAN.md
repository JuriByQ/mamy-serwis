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
| E5 (**gotowe lokalnie 2026-12-06**, migracja `…210000`; wyzwalacz stoi na `order_status_history`, nie na `service_orders.status`: każda zmiana statusu, kontrola jakości i wydanie już tam trafiają, a czas pauzy jest dokładnie czasem wpisu) | `order_sla_pauses` uzupełniane wyzwalaczem na statusie, jedna otwarta pauza na zlecenie, `sla_limits` bez wartości, widok trzech czasów, uzupełnienie pauz z historii | testy SLA | E1a |
| E6 (**gotowe lokalnie 2026-12-06**, migracja `…220000`; D30 i D31, odcinki w `work_timer_segments`) | `work_timers` rozbudowane do sesji, segmenty i zdarzenia, jeden trwający segment na pracownika, osobne sesje techników, ręczny czas i korekty z uzasadnieniem | testy timera, w tym równoczesne starty | E1b |
| E7 (**gotowe lokalnie 2026-12-06**, bez migracji) | podsumowanie realizacji; oś czasu z P0.13 rozszerzona o SLA, sesje, notatki, komunikaty i usunięcia | przegląd na 1100 i 390 px | E2, E4–E6 |
| E8 (**gotowe lokalnie 2026-12-06**, migracja `…230000`, ekran `/zlecenia/statystyki`) | statystyki czasu pracy i SLA, osobno | testy zapytań i E2E | E5, E6 |
| E9a (**poprawka 2026-12-07, w `main` (PR #7) i w chmurze**, migracja `…20261207000000_document_privacy`) | kopia dokumentu z jawną listą pól (bez `devices.notes`, `order_releases.notes`, `quality_checks.notes` i autora kontroli), strażnik zapisu na `documents`, rzutowanie starszych kopii na pola publiczne przy odczycie | pgTAP `document-privacy`, testy jednostkowe i E2E | E2, E9 |
| E9 (**lokalna część wykonana 2026-12-06**, chmura czeka na kopię i zgodę) | pełne testy jednostkowe, integracyjne, E2E, bezpieczeństwa; razem z P0.14 | wszystkie krytyczne PASS | E1a–E8 |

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

## Rozszerzenia na nowym układzie (po U1–U3, ustalone 2026-12-06)

Układ ekranów: `docs/superpowers/specs/2026-12-06-przebudowa-ux-design.md` (zlecenie na jednym ekranie z „Przebiegiem”, panel boczny, menu: „+ Nowe zlecenie”, Dziś, Zlecenia, Klienci, Ustawienia). U1–U3 są w `main`. U4 (punkty notatki i wybór na wydruk) wchodzi razem z E2, po E1b.

| Etap | Miejsce w interfejsie |
|---|---|
| E1b | Ustawienia widzi tylko admin, z wyjątkiem szablonów (pracownik nimi zarządza). W „Zleceniach” może dojść widok „Moje”. Wszystkie nowe ekrany używają tego samego sprawdzenia roli co stare. |
| E2 | Punkty notatki pod stoperem (U4) i filtr „Notatki” w Przebiegu. Komunikaty dla klienta: osobna sekcja „Dla klienta” w panelu bocznym z podglądem i filtr „Klient” w Przebiegu. Wybór notatek w oknie wydania i zwrotu (odstępstwa 1–3 z rozdziału 11 projektu UX). |
| E3 | Przycisk „Wstaw szablon” przy polach tekstowych (notatka, komunikat, uzasadnienie); zarządzanie szablonami w Ustawieniach, także dla pracownika. |
| E4 | „Edytuj” przy terminie, priorytecie i sekcji „Urządzenie” w panelu bocznym (dziś tylko odczyt); „Usuń” w menu „•••”; widok „Usunięte” w „Zleceniach” pod „Więcej”. Dziś, listy i liczby pomijają usunięte. |
| E5 | Znacznik SLA w nagłówku zlecenia; sekcja „Czasy” (trzy czasy) w panelu bocznym; pauzy w Przebiegu; limity SLA w Ustawieniach: pracownik je widzi (decyzja 2026-12-06), zmienia tylko admin. |
| E6 | Stoper w panelu bocznym przebudowany pod sesje techników (jeden trwający odcinek na pracownika, osobne sesje); ręczny czas i korekty przy „Zakończ krok” i w Przebiegu. Do E6 obowiązuje układ z U2 (wiersz na każdą otwartą czynność, D25). |
| E7 | Podsumowanie na górze ekranu zlecenia; Przebieg z nowymi rodzajami wpisów (SLA, sesje, notatki, komunikaty, usunięcia). Przebieg opiera się na `timeline.ts`, więc zdarzenia audytu z E1a trzeba tam podłączyć jawnie. |
| E8 | Widok „Statystyki” w „Zleceniach” z odnośnikiem z „Dziś”; menu zostaje z pięcioma pozycjami. **Statystyki widzi także pracownik** (decyzja właściciela 2026-12-06). |

Decyzje właściciela z 2026-12-06: pracownik widzi statystyki; komunikaty dla klienta mają własną sekcję w panelu bocznym; układ stopera dopasowany do E6 w planie (zmiana kodu dopiero w E6).

## Wykonanie E1b

- Migracja `20261206125000_roles.sql`, plan `docs/superpowers/plans/2026-12-06-e1b-roles.md`.
- Rola `employee`, `private.is_staff()`, powiązanie konta z profilem (`employees.user_id`, `link_employee_account`), D34 w diagnostyce, dzienniku, kontroli i stoperze.
- Interfejs: menu bez Ustawień dla pracownika, wybór wykonawcy ograniczony do własnego profilu, historia zmian klienta tylko dla admina, powiązanie konta w Ustawieniach.
- Rozstrzygnięte 2026-12-06: wydanie sprzętu też zapisuje się jako własny profil (D34; interfejs już tak działał, baza dostała to samo sprawdzenie). Rozstrzygnięte 2026-12-06: pracownik widzi limity SLA (tylko odczyt), zmienia je admin.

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
- rozstrzygnięte w E4: stare wartości opisu usterki, uwag i numeru seryjnego nie trafiają do audytu (zapisuje on tylko nazwy pól);
- D9 zamknięte: tylko wydruk HTML ze snapshotu, bez archiwum PDF;
- D8 (treść warunków przyjęcia) czeka na treść od właściciela. D17: mechanizm anonimizacji zrobiony (migracja `…200000`); okres przechowywania ustalony: 1 rok (365 dni, 2026-12-06). D8 jest warunkiem produkcji z prawdziwymi klientami.

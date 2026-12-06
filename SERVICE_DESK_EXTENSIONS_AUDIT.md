# ServiceDesk 2.0: audyt przed rozszerzeniem

**Data:** 2026-12-05. **Stan:** gałąź `feature/p0-13-audit-history`, commit `b4757e9`.
**Metoda:** czytanie kodu, migracji i dokumentów; w chmurze Development tylko odczyt listy migracji i liczby wierszy. Testów w ramach audytu nie uruchamiano; wyniki testów pochodzą z `TEST_REPORT.md`.

Wymagania: `SERVICEDESK_SPEC_ADDENDUM.md`.

## 1. Architektura

Modularny monolit Next.js (App Router) i Supabase. Zapisy zleceń przez funkcje `security definer`, odczyty z RLS. Dostęp ma tylko rola `admin`. Błędy zapisów trafiają do logów jako operacja i kod (`src/lib/log-error.ts`).

| Środowisko | Stan |
|---|---|
| Lokalnie | 11 migracji, 17 tabel |
| Chmura Development | 10 migracji (do `work_timers`); `audit_history` (P0.13) niezastosowana; `work_timers` i `work_logs` puste, 2 zlecenia, 3 dokumenty |
| Produkcja | brak |

## 2. Model danych

`customers`, `employees`, `service_catalog`, `service_orders`, `devices`, `order_services`, `order_parts`, `monthly_counters`, `order_status_history`, `order_assignments`, `audit_logs`, `diagnostics`, `work_logs`, `work_timers`, `documents`, `quality_checks`, `order_releases`. Szczegóły: `DATABASE_SCHEMA.md`.

## 3. Statusy, dziennik, dokumenty, historia

- 11 statusów, kontrolowane przejścia, blokada wiersza i oczekiwanego statusu.
- Dziennik i diagnostyka tylko dopisywane; korekta to nowy wpis.
- Stoper (D25): play i pauza przy czynności, liczy baza, zakończenie tworzy wpis dziennika, otwarty pomiar blokuje zamknięcie zlecenia.
- Dokumenty to niezmienne kopie; wydanie ma wybór treści (D24), domyślnie nic.
- P0.13: oś czasu zlecenia (`src/modules/orders/timeline.ts`), lista zmienionych pól klienta, D27, kontrola spójności `private.consistency_problems`.
- Audyt zapisuje nazwy zmienionych kolumn, bez wartości.

## 4. Zgodność z wymaganiami

| Obszar | Stan | Co jest | Czego brakuje |
|---|---|---|---|
| Konta i role (D33, D34) | brak | jedno konto admina w chmurze; konta bez dostępu tylko w testach | rola `employee`, powiązanie konta z pracownikiem, uprawnienia w bazie i aplikacji |
| Notatki i komunikaty | brak | `devices.notes`, `customers.notes`, notatka statusu | notatki zlecenia z widocznością i historią, komunikaty, publikacja |
| Wybór treści wydania | częściowo | kroki, notatki, czas, ustalenia, rekomendacje | edycja treści, nowe pozycje, notatki publiczne, testy, części, szablony, podgląd |
| Szablony | brak | wzorzec włączania i wyłączania w katalogu usług | całość |
| SLA | brak | statusy oczekiwania i historia z czasami | pauzy, obliczenia, widok, limity |
| Timer | sprzeczny | pomiar po stronie bazy, trwa po zamknięciu strony | segmenty i zdarzenia, jeden aktywny na technika (D30), osobne sesje techników, uzasadnienie korekt (D31) |
| Soft delete | brak | role aplikacji nie mają prawa `delete`; numer niezmienny | kolumny, funkcje, filtry, ekran usuniętych |
| Audyt | częściowo | historia statusów i przypisań, dokumenty, `audit_logs`, oś czasu | zdarzenia timera, SLA, publikacji, usunięcia; wartości (D35) |
| Edycja zlecenia i urządzenia | brak | edycja klienta i technika | zmiana priorytetu, terminu, opisu i danych urządzenia |
| Podsumowanie i dashboard | częściowo | oś czasu, 9 kart panelu | trzy czasy, technicy, sesje, statystyki |

## 5. Problemy znalezione w kodzie

1. Kopia dokumentu zawiera `devices.notes` (uwagi wewnętrzne). Nie są drukowane, ale `private.document_snapshot` zapisuje je w danych dokumentu.
2. Bez osobnego wyboru drukują się: opis usterki, opisy usług, uwagi z kontroli jakości, uwagi przy wydaniu i powód zwrotu pobrany z notatki statusu (D37).
3. Stoper: unikalność dotyczy pary zlecenie i czynność, więc jeden pracownik może mieć wiele pomiarów, a drugi technik przy tej samej czynności wznawia cudzy.
4. Przy zakończeniu pomiaru wpis dziennika można przypisać innemu pracownikowi niż właściciel pomiaru.
5. Korekta czasu nie ma pola uzasadnienia.
6. Historia statusów dostaje czas rozpoczęcia transakcji (`now()`). Przy równoczesnych zmianach kolejność czasów może się rozjechać; dla SLA potrzebny `clock_timestamp()`.
7. Z czytania kodu, nietestowane: utrata połączenia przy kliknięciu w stoperze może skończyć się ekranem błędu. Pomiar w bazie trwa dalej.

## 6. Usuwanie danych

Aplikacja niczego nie usuwa fizycznie; klucze obce `on delete restrict`, historia chroniona wyzwalaczami. Soft delete wymaga filtrowania widoku `order_list` (panel, listy, kolejki, wyszukiwarka), osobno list raportów, dziennika i dokumentów, osi czasu i kontroli spójności, a wszystkie funkcje zapisujące muszą odrzucać usunięte zlecenie.

## 7. Testy

Według `TEST_REPORT.md` P0.13 lokalnie: unit 123/123, pgTAP 234/234, integracyjne 44/44, E2E 64/64. CI nie istnieje. Częściowo pokrywają rozszerzenie: niezmienność dokumentów, historia statusów i techników, brak uwag o urządzeniu na wydruku przyjęcia, podstawy stopera, ślad audytu. Brak testów SLA, szablonów, soft delete, komunikatów i roli pracownika. Test stopera sprawdza dwa pomiary naraz, wbrew D30.

## 8. Poza rozszerzeniem, nadal otwarte

D8 (warunki przyjęcia), D9 (archiwum dokumentów), D17 (RODO), P0.14, CI, kopia z odtworzeniem, produkcja, sprawdzenie ekranów w podglądzie po zalogowaniu.

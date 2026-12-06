# ServiceDesk 2.0: rozszerzenie specyfikacji

**Data:** 2026-12-05. **Status:** wymagania i decyzje D28–D39 zatwierdzone; wdrażanie rozpoczęte 2026-12-06 (E1a).

Dokument scala trzy teksty właściciela: „Rozszerzenie systemu serwisowego”, „Uzupełnienie specyfikacji 1.1” i „Obowiązkowe zatwierdzone decyzje”, razem z rozstrzygnięciami z rozmowy z 2026-12-05. Rozszerza `SERVICEDESK_ROADMAP.md`. Stan kodu: `SERVICE_DESK_EXTENSIONS_AUDIT.md`. Etapy: `SERVICE_DESK_EXTENSIONS_PLAN.md`.

## 1. Hierarchia przy konflikcie

1. Decyzje D28–D39 (rozdział 2).
2. Pozostałe wymagania tego dokumentu.
3. Roadmapa.
4. Obecna implementacja: stan techniczny do dostosowania.

Zmiana zatwierdzonego wymagania wymaga zgody właściciela.

## 2. Decyzje

| ID | Temat | Decyzja | Zastępuje |
|---|---|---|---|
| D28 | SLA | Czas kalendarzowy 24/7. Pauza tylko w `waiting_customer` i `waiting_parts`. Start `received_at`. Koniec przy `ready_for_pickup`, `cancelled` lub `uneconomical`. | |
| D29 | Historia pauz | Tabela `order_sla_pauses`, bez drugiej historii statusów. | |
| D30 | Timer | Jeden aktywny timer na technika we wszystkich zleceniach. Wstrzymany nie jest aktywny. Start przy trwającym gdzie indziej: odmowa ze wskazaniem zlecenia. | „kilka stoperów naraz” z D25 |
| D31 | Czas pracy | Jeden rejestr czasu. Wpis bez timera to ręczny czas z uzasadnieniem. Dotychczasowe minuty zostają jako ręczne. | w D23 i D25 ręczne minuty bez uzasadnienia |
| D32 | Szablony | Pracownicy i admin tworzą, edytują i wyłączają szablony. Kategoriami zarządza admin. | „tylko admin” z obu uzupełnień |
| D33 | Konta | Kilka kont, role `admin` i `employee`, podział uprawnień w rozdziale 3. | D10; „indywidualne konta” poza MVP |
| D34 | Wykonawca | Pracownik zapisuje diagnostykę, prace, kontrolę i czas tylko jako on sam. Admin może wskazać inną osobę. | |
| D35 | Audyt wartości | Dla danych nieosobowych audyt przechowuje starą i nową wartość. Historia danych klienta osobno, z możliwością anonimizacji. | w D26 „bez starych wartości” |
| D36 | Komunikaty | Bez portalu: zapisywane w systemie i do wyboru na wydruk. Teksty domyślne w rozdziale 5. | |
| D37 | Powód zwrotu | Na wydruk idzie osobny tekst dla klienta, nie wewnętrzna notatka statusu. | |
| D38 | Usuwanie | Tylko admin, w każdym statusie, z obowiązkowym powodem. Trwający timer trzeba najpierw zakończyć. Przywraca tylko admin. | |
| D39 | Kolejność | Etapy według planu rozszerzeń. CI i sprawdzona kopia z odtworzeniem przed pierwszą nową migracją rozszerzenia w chmurze. | |

Limity SLA dla `normal`, `high` i `urgent` nie są ustalone. Nie wymyślamy ich i nie pokazujemy przekroczeń SLA bez zatwierdzonych wartości.

## 3. Uprawnienia (D33)

| Czynność | Pracownik | Admin |
|---|---|---|
| Przeglądanie zleceń i klientów, historia zlecenia | tak | tak |
| Przyjęcie zlecenia, edycja klienta | tak | tak |
| Statusy, diagnostyka, dziennik, notatki | tak | tak |
| Kontrola jakości, wydanie, dokumenty | tak | tak |
| Przypisywanie techników | tak | tak |
| Własny timer i korekta własnego czasu z uzasadnieniem | tak | tak |
| Korekta cudzego czasu | nie | tak |
| Tworzenie, edycja i wyłączanie szablonów | tak | tak |
| Kategorie szablonów | nie | tak |
| Usunięcie logiczne i przywrócenie zlecenia | nie | tak |
| Edycja danych zlecenia i urządzenia | tak | tak |
| Publikowanie i wycofywanie komunikatów dla klienta | tak | tak |
| Pracownicy, konta, katalog usług, zmiana limitów SLA | nie | tak |
| Odczyt limitów SLA (decyzja 2026-12-06) | tak | tak |
| Pełny audyt | nie | tak |

Konta mogą się rejestrować samodzielnie (decyzja właściciela 2026-12-06, zmienia wcześniejsze „rejestracja wyłączona”). Konto bez roli nie ma dostępu do niczego; administrator w Ustawieniach wybiera konto z listy, wiąże je z profilem pracownika i nadaje rolę `employee`. Rolę `admin` nadaje właściciel poza aplikacją. Rola tylko z `app_metadata`.

## 4. Informacje wewnętrzne i dla klienta

- Każda informacja ma widoczność. Rozwiązanie: ENUM `visibility` (`internal`, `public`), domyślnie `internal`, wspólny dla notatek i szablonów.
- Notatki wewnętrzne: widoczne tylko dla zalogowanych uprawnionych, nigdy dla klienta, nie kopiowane do dokumentu wydania ani publicznych endpointów, z autorem, datą, historią i audytowanymi korektami.
- Informacje publiczne: świadomie oznaczone, można je poprawić przed publikacją, wybrać na dokument i użyć jako komunikat. Zmiana opublikowanej zostawia historię. Publiczna nie trafia na dokument automatycznie.
- Ekran „Podsumowanie serwisu: informacje dla klienta” przed wydaniem: zaznaczanie i odznaczanie, edycja treści, nowa informacja, szablony, podgląd dokumentu.
- Wybrana treść trafia do kopii w `documents`. Ponowny wydruk korzysta z kopii. Późniejsze zmiany źródeł jej nie zmieniają.
- Nie ujawniamy klientowi wewnętrznych przyczyn opóźnień.
- **Zasada „wewnętrzne domyślnie, publiczne po świadomym wyborze” dla dokumentów (poprawka 2026-12-07).** Kopia dokumentu (`documents.snapshot`) jest osobnym, ograniczonym obiektem z jawną listą pól. Uwagi przy urządzeniu (`devices.notes`), uwagi z kontroli jakości (`quality_checks.notes`) i uwagi przy wydaniu (`order_releases.notes`) są wewnętrzne i nie trafiają do kopii, a kopia nie zawiera autora kontroli. Tekst dla klienta powstaje wyłącznie jako komunikat dla klienta (szkic, publikacja) i trafia na wydruk po zaznaczeniu przy wydaniu. Szczegóły: `docs/DECYZJE.md`, decyzja D41.

## 5. Komunikaty o statusie

Status operacyjny i komunikat dla klienta są rozdzielone. ENUM statusów bez zmian.

| Status | Domyślny komunikat |
|---|---|
| `received` | Przyjęliśmy urządzenie do serwisu |
| `waiting_diagnostics` | Urządzenie oczekuje na diagnostykę |
| `diagnostics` | Trwa diagnostyka urządzenia |
| `waiting_customer` | Oczekujemy na decyzję klienta |
| `waiting_parts` | Oczekujemy na dostawę części |
| `in_progress` | Urządzenie jest w trakcie naprawy |
| `quality_check` | Trwa końcowa kontrola urządzenia |
| `ready_for_pickup` | Urządzenie jest gotowe do odbioru |
| `completed` | Urządzenie zostało wydane |
| `cancelled` | Zlecenie zostało anulowane |
| `uneconomical` | Naprawa jest nieopłacalna |

Wymagane: indywidualny komunikat dla zlecenia, publikowanie i wycofywanie, historia zmian. Portalu klienta nie budujemy; model ma umożliwiać go później.

## 6. Trzy czasy i SLA

| Wartość | Znaczenie |
|---|---|
| Czas kalendarzowy | od przyjęcia do wydania |
| Czas pracy | suma aktywnych odcinków wszystkich techników |
| Czas SLA | czas od przyjęcia do końca SLA (D28) bez pauz |

Wartości nie wolno mieszać ani przedstawiać czasu pauzy jako pracy.

Pauzy (`order_sla_pauses`): `id`, `order_id`, `pause_reason`, `paused_at`, `resumed_at` (puste, gdy trwa), `created_by`, `resumed_by`, `created_at`.

- Powód wynika ze statusu; notatka statusu go uzupełnia. Inne przyczyny wymagają osobnej zgody.
- Wiele okresów, bez nakładania; zamkniętego nie wznawia się drugi raz; historii nie da się usunąć z interfejsu.
- Stan pauzy zawsze zgodny ze statusem; równoczesne zmiany nie liczą czasu podwójnie.
- Liczenie po stronie serwera ze znaczników czasu.
- Na zleceniu: czas naliczony i wstrzymany, stan zegara, liczba pauz, powody i historia wznowień.
- Architektura ma pozwalać później dodać limity i godziny robocze. Kalendarza i godzin otwarcia nie implementujemy.

## 7. Timer i sesje pracy

- Przyciski START, PAUZA, WZNÓW, ZAKOŃCZ; sesja ma technika, zlecenie, czynność, początek, koniec i status; aktywne odcinki jako segmenty.
- Źródłem czasu są znaczniki w bazie. Sekund nie zapisujemy w pętli.
- Odświeżenie, zamknięcie przeglądarki, ponowne otwarcie i chwilowa utrata połączenia nie kończą sesji.
- Ograniczenie z D30 egzekwuje baza, także przy równoczesnych próbach. Operacje są idempotentne.
- Różni technicy mogą jednocześnie pracować nad tym samym zleceniem. Nakład to suma ich czasów (dwóch po 30 minut to 60 minut).
- START, PAUZA, WZNÓW i ZAKOŃCZ są trwałe i audytowane.
- Dziennik opisuje, co zrobiono; sesje, ile to trwało. Nie powstają dwa niezależne rejestry tego samego czasu.
- Korekta czasu wymaga uzasadnienia i tworzy wpis audytowy.
- Pokazujemy czas każdego technika, łączny nakład, liczbę sesji i historię odcinków.

## 8. Szablony

- Pola: nazwa, treść, kategoria, widoczność, aktywność, autor, daty utworzenia i aktualizacji.
- Kategorie: czynności serwisowe, diagnostyka, komunikaty dla klienta, notatki wewnętrzne, zalecenia.
- Wyszukiwanie, filtrowanie, wstawianie, edycja wstawionej treści bez zmiany szablonu.
- Wstawienie nie publikuje. Szablonu `internal` nie da się użyć jako treści publicznej bez świadomej zmiany i walidacji.
- Jeden wspólny mechanizm dla diagnostyki, dziennika, notatek, informacji dla klienta i wydania.
- Zawartość początkowa (do edycji): czyszczenie układu chłodzenia z wymianą pasty; wymiana SSD; wymiana RAM; instalacja systemu; aktualizacja sterowników; testy stabilności; diagnostyka zasilania; diagnozy: dysk, pamięć RAM, chłodzenie, zasilanie, płyta główna, brak usterki; komunikaty: gotowe do odbioru, diagnostyka zakończona, oczekiwanie na decyzję, oczekiwanie na części, naprawa zakończona pomyślnie, naprawa nieopłacalna.

## 9. Soft delete

- `deleted_at`, `deleted_by`, `deletion_reason` na zleceniu.
- Usunięte znika ze standardowych list i wyszukiwarki; dane, historia, powiązania i dokumenty zostają, dostępne dla admina.
- Przywrócenie zeruje `deleted_at`, zachowuje numer, powiązania i historię, zapisuje zdarzenie audytowe.
- Bez fizycznego `DELETE` i bez kaskadowego usuwania historii. Filtry i ochrona także w bazie, nie tylko w interfejsie.
- Klientów i pracowników nie obejmujemy bez osobnej analizy (klienci: D17).

## 10. Audyt i historia

- Audytowane: status, priorytet, przypisanie i zmiana technika, pauza i wznowienie SLA, zdarzenia timera, korekta czasu, publikacja komunikatu, zmiana informacji publicznej, usunięcie, przywrócenie, dokument, dane klienta i urządzenia.
- `actor_id` to zalogowany użytkownik, `employee_id` to wskazany wykonawca.
- Nie tworzymy `ticket_updates` ani innego dublującego strumienia. Historia zlecenia łączy istniejące tabele w jedną chronologię.
- Wpis statusu: poprzedni i nowy status, autor, data, uzasadnienie, powiązane zdarzenie SLA.
- Przyszłe ceny i kosztorysy też podlegałyby audytowi; nie są częścią rozszerzenia.

## 11. Podsumowanie zlecenia i dashboard

- Podsumowanie realizacji: przyjęcie, wydanie, czas kalendarzowy, SLA naliczone i wstrzymane, czas pracy, liczba sesji, zaangażowani technicy.
- Informacje dla klienta: wykonane czynności, wymienione części, diagnostyka, testy, zalecenia, opublikowane komunikaty.
- Informacje wewnętrzne: notatki techniczne i organizacyjne, zamówienia części, linki, ustalenia.
- Historia: statusy, przypisania, SLA, dziennik, sesje, dokumenty, audyt.
- Dashboard: czas pracy w miesiącu i według techników, średni nakład, średni czas SLA, zlecenia z wstrzymanym SLA, oczekujące na klienta i na części, przekroczone SLA dopiero po ustaleniu limitów. Czas pracy i SLA osobno.

## 12. Zasady bezpieczeństwa i migracji

- Przed wdrożeniem audyt i zatwierdzony plan.
- RLS na każdej nowej tabeli; filtrowanie w React nie wystarcza; `service_role` nigdy w przeglądarce; walidacja po stronie serwera.
- Zmiany tylko migracjami, bez resetu bazy, usuwania tabel i zbędnej zmiany rekordów; zgodność z istniejącymi zleceniami; produkcja po osobnej kontroli.
- Testu nieuruchomionego nie oznaczamy jako zaliczonego.
- Bez portalu klienta, kosztorysów i płatności.

## 13. Testy akceptacyjne

| Obszar | Testy |
|---|---|
| Komunikacja | notatka wewnętrzna nie trafia na dokument ani do komunikatu; informacja publiczna do wyboru; edycja przed publikacją; niezmienna kopia; historia publikacji; status oddzielony od komunikatu; brak publicznego dostępu |
| SLA | start; pauza; wznowienie; wiele pauz; poprawna suma; brak podwójnego liczenia i naliczania w pauzie; pauza dla klienta i części; historia; synchronizacja ze statusem; 24/7 |
| Timer | start, pauza, wznowienie, stop; odświeżenie, zamknięcie, ponowne otwarcie; wielu techników równolegle; jeden aktywny na technika, także przy równoczesnych próbach; suma; korekta i jej audyt |
| Szablony | wyszukiwanie; filtr; wstawienie; edycja po wstawieniu; tworzenie, edycja, wyłączenie; zachowana widoczność; brak automatycznej publikacji; kategorie tylko dla admina |
| Soft delete i audyt | usunięcie; znika z list; zostaje w bazie z historią; przywrócenie tylko przez admina z tym samym numerem; audyt; historia statusu i technika; blokada fizycznego usuwania |
| Role | każda czynność z rozdziału 3 sprawdzona dla pracownika, admina, konta bez roli i anonima |

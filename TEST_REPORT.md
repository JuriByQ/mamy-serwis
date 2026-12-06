# Raport testów

## E9 testy końcowe (lokalnie), 2026-12-06, gałąź `feature/e2-notes`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Migracje od zera (`supabase db reset`) | PASS | 25 migracji stosuje się czysto |
| Testy bazy (pgTAP) | PASS | 587/587, w tym nowy strażnik strukturalny (RLS, anon, search_path, widoki, schemat private) |
| Unit | PASS | 289/289 |
| Integracyjne | PASS | 61/61 na świeżej bazie |
| E2E (build produkcyjny) | PASS | 126/126 na świeżej bazie |
| Zależności (`npm audit --omit=dev`) | PASS | 0 podatności |
| Lint schematu (`supabase db lint`) | PASS z uwagami | tylko ostrzeżenia o niejawnych rzutowaniach literałów w dwóch starszych funkcjach |
| Paczka przeglądarki | PASS | bez kluczy serwisowych (44 pliki) |
| Lint, typy, format, build | PASS | bez uwag |
| T29 kopia i odtworzenie, baza lokalna | PASS | 39 pozycji zgodnych, niespójności 0 |
| T29 kopia i odtworzenie, baza w chmurze | PASS | 2026-12-06: kopia projektu `ggtgmkumhxteorjnngia` (1 klient, 2 zlecenia, 3 dokumenty) odtworzona w jednorazowej bazie, 30 pozycji zgodnych, niespójności 0, RLS i uprawnienia anon bez uwag |
| T28 wdrożenie migracji w chmurze | PASS | 2026-12-06 po kopii i zgodzie właściciela: plan zgodny z oczekiwanymi 14 migracjami, zastosowane, 25 migracji w historii; kontrola po: 26 tabel, 0 bez RLS, 0 uprawnień anon, 0 funkcji dla anon, widok z `security_invoker`; dane bez zmian (2 zlecenia, 4 pracowników, 4 usługi, 1 konto) |
| Przegląd wizualny, makieta, wydruk A4 | NOT RUN | po stronie właściciela |

## E8 statystyki (lokalnie), 2026-12-06, gałąź `feature/e2-notes`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Testy bazy (pgTAP) | PASS | 581/581, w tym 20 nowych (`statistics.test.sql`: liczby według priorytetu, SLA trwające, przekroczenia tylko z limitem, nakład z korektą liczoną raz, odrzucony pomiar, technicy i sesje, usunięte zlecenia, uprawnienia) |
| Unit | PASS | 289/289, w tym 5 nowych (okres, priorytety, przekroczenia, sumy) |
| Integracyjne | PASS | 61/61 (anonim 42501, konto bez roli puste wyniki) |
| E2E | PASS | 126/126, w tym ekran statystyk z Dziś, okresy i widok pracownika |
| Lint, format, build, paczka | PASS | bez uwag |
| Chmura | NOT RUN | migracja `…230000` nie jest wdrożona |
| Przegląd wizualny | NOT RUN | ekran statystyk do obejrzenia przez właściciela |

## E7 podsumowanie i Przebieg (lokalnie), 2026-12-06, gałąź `feature/e2-notes`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Unit | PASS | 284/284, w tym 5 nowych (odcinki i usunięcie w osi czasu, filtry, podsumowanie) |
| Testy bazy (pgTAP) | PASS | 561/561 (bez zmian, E7 nie ma migracji) |
| Integracyjne | PASS | 60/60 |
| E2E | PASS | 125/125; test układu na 375 px wykrył i pilnuje, że główna akcja zostaje na pierwszym ekranie |
| Lint, format, build, paczka | PASS | bez uwag |
| Przegląd wizualny 1100 i 390 px | NOT RUN | do zrobienia przez właściciela przy porównaniu z makietą |

## E6 sesje stopera (lokalnie), 2026-12-06, gałąź `feature/e2-notes`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Testy bazy (pgTAP) | PASS | 561/561, w tym 32 nowe (`timer-sessions.test.sql`: odcinki, D30 z numerem zlecenia i indeksem, dwóch techników, pauza i wznowienie, suma odcinków, audyt, niezmienność, uzasadnienie czasu, korekty) |
| Unit | PASS | 279/279 (wiersze sesji, czas techników, odcinki) |
| Integracyjne | PASS | 60/60 (`work_timer_segments` odrzuca anonima) |
| E2E | PASS | 125/125, w tym D30 między zleceniami, dwóch techników w jednym zleceniu, uzasadnienie zmiany czasu |
| Lint, format, build, paczka | PASS | bez uwag |
| Chmura | NOT RUN | migracja `…220000` nie jest wdrożona |

## E5 SLA (lokalnie), 2026-12-06, gałąź `feature/e2-notes`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Testy bazy (pgTAP) | PASS | 527/527, w tym 27 nowych (`sla.test.sql`: otwarcie i zamknięcie pauz, powody, jedna otwarta pauza, anulowanie w pauzie, niezmienność, sumy czasów, limity, przekroczenie, uprawnienia, audyt) |
| Unit | PASS | 271/271, w tym 16 nowych (format czasu, znacznik, pauzy w Przebiegu) |
| Integracyjne | PASS | 59/59 (nowe tabele odrzucają anonima) |
| E2E | PASS | 122/122, w tym znacznik i Czasy przy pauzie, Przebieg, limity admina, limity tylko do odczytu dla pracownika |
| Lint, format, build, paczka | PASS | bez uwag |
| Chmura | NOT RUN | migracja `…210000` nie jest wdrożona |

## D17 anonimizacja klienta (lokalnie), 2026-12-06, gałąź `feature/e2-notes`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Testy bazy (pgTAP) | PASS | 500/500, w tym 20 nowych (`customer-anonymization.test.sql`: uprawnienia, powód, otwarte zlecenia, czyszczenie karty, historii, migawek i odbierającego, zamrożenie, niezmienność dokumentów) |
| Unit | PASS | 255/255 |
| Integracyjne | PASS | 57/57 |
| E2E | PASS | 120/120, w tym nowy test: blokada przy otwartym zleceniu, anonimizacja po anulowaniu, zamrożona karta, brak danych na ekranie zlecenia i w wyszukiwarce |
| Lint, format, build | PASS | bez uwag |
| Chmura | NOT RUN | migracja `…200000` nie jest wdrożona; w chmurze zmieniono tylko ustawienia Auth (rejestracja, Site URL, adres przekierowania) |

## E1b role (lokalnie), 2026-12-06, gałąź `feature/e1b-roles`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Punkt odniesienia przed zmianami | PASS | unit 217, pgTAP 268, integracyjne 46, E2E 104 |
| Nowy test bazy przed migracją | FAIL (oczekiwany) | brak `link_employee_account` i kolumny `user_id` |
| TypeScript, lint, format, build, paczka bez kluczy serwisowych | PASS | kod 0, 40 plików |
| Unit | PASS | 228/228, w tym 11 nowych (role, menu) |
| Testy bazy (pgTAP) | PASS | 313/313, w tym 45 nowych (`roles.test.sql`) i wszystkie dotychczasowe bez zmian |
| Integracyjne | PASS | 52/52, w tym 6 nowych (pracownik, konto bez roli) |
| E2E | PASS | 105/105, w tym nowy test pracownika (menu bez Ustawień, wybór tylko własnego profilu, brak historii zmian klienta, konto bez profilu) |
| Wszystkie migracje od zera na jednorazowej bazie i testy bazy | PASS | 313/313 |
| CI na GitHubie, chmura | NOT RUN | czeka na commit i push; bez zmian w chmurze |
| Prawdziwy telefon, ekrany w przeglądarce | NOT RUN | tylko testy automatyczne |

## E1a (lokalnie), 2026-12-06, gałąź `feature/e1a-audit`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Punkt odniesienia przed zmianami (`1b6d338`) | PASS | unit 123, pgTAP 234, integracyjne 44, E2E 65 |
| Nowe testy bazy przed migracją | FAIL (oczekiwany) | brak kolumny, tabeli i wyzwalacza czasu |
| TypeScript, lint, format, build, paczka bez kluczy serwisowych | PASS | kod 0, 35 plików |
| Unit | PASS | 123/123 |
| Testy bazy (pgTAP) | PASS | 268/268, w tym 34 nowe |
| Integracyjne | PASS | 45/45, w tym nowa tabela dla anonima |
| E2E | PASS | 65/65 |
| Wszystkie migracje od zera na jednorazowej bazie i testy bazy | PASS | 268/268 |
| Kopia lokalnej bazy po migracji i próbne odtworzenie | PASS | 31/31 pozycji zgodnych |
| CI na GitHubie (przed scaleniem z `main`) | PASS | uruchomienie 47588767869: wszystkie sprawdzenia zielone |
| Chmura | NOT RUN | bez zmian w chmurze |

## U3 przyjęcie w krokach (lokalnie), 2026-12-06, gałąź `feature/u3-przyjecie`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 217/217 |
| Testy bazy (pgTAP) | PASS | 234/234 |
| Integracyjne | PASS | 45/45 |
| E2E | PASS | 103/103; ostrzeżenia `@supabase/ssr` o ciasteczku pochodzą z testu, który celowo je psuje |
| `npm audit` | PASS | 0 podatności |
| Porównanie z makietą, 1280×800 i 375×812: kroki Klient, Urządzenie, Usterka i usługi | PASS po poprawkach | zrzuty obejrzane; poprawione: numery kroków, przyciski „Wstecz/Dalej” po prawej, tytuł strony |
| Krok „Podsumowanie” na zrzucie | NOT RUN | tylko testy automatyczne |
| Prawdziwy telefon, CI na GitHubie, chmura | NOT RUN | bez pusha |

## U2 ekran zlecenia (lokalnie), 2026-12-06, gałąź `feature/u2-zlecenie`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 211/211 |
| Testy bazy (pgTAP) | PASS | 234/234 |
| Integracyjne | PASS | 45/45 |
| E2E | PASS | 87/87; ostrzeżenia `@supabase/ssr` o ciasteczku pochodzą z testu, który celowo je psuje |
| `npm audit` | PASS | 0 podatności |
| Paczka przeglądarki bez kluczy serwisowych | PASS | 40 plików |
| Porównanie z makietą, 1280×800 i 375×812: przyjęte, w diagnostyce, w realizacji, kontrola, gotowe, wydane, anulowane | PASS po poprawkach | zrzuty (obejrzane: w realizacji, kontrola, wydane, anulowane, gotowe na telefonie); poprawione: brak ramek przycisków, niewidoczne strzałki zwijanych sekcji, „+ Dodaj wpis” pod usterką, „Przebieg” w jednej karcie z datą i kropką, sekcje boczne w jednej karcie |
| Zlecenie od przyjęcia do wydania samą klawiaturą | PASS | skrypt Playwright, tylko klawisze, do statusu „Wydane klientowi” |
| Prawdziwy telefon, CI na GitHubie, chmura | NOT RUN | bez pusha |

## U1 przebudowa interfejsu (lokalnie), 2026-12-06, gałąź `feature/u1-nawigacja`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 145/145 |
| Testy bazy (pgTAP) | PASS | 234/234 |
| Integracyjne | PASS | 45/45 |
| E2E | PASS | 75/75; ostrzeżenia `@supabase/ssr` o ciasteczku w logu pochodzą z testu, który celowo je psuje |
| `npm audit` zależności produkcyjnych | PASS | 0 podatności |
| Paczka przeglądarki bez kluczy serwisowych | PASS | 38 plików |
| Porównanie z makietą, 1280×800 i 375×812: Dziś, Zlecenia, Klienci, nowe zlecenie, ekran zlecenia, aktywność, wydruk A4 | PASS po poprawkach | zrzuty obejrzane; poprawione: brak koloru liczb na „Dziś”, brak typu urządzenia w kolumnach techników, etykiety w stosie, łamanie numeru na telefonie |
| Logowanie i Ustawienia na zrzutach | NOT RUN | tylko testy automatyczne |
| Logo w menu i na telefonie | PASS | E2E 77/77, unit 145/145; zrzuty 1280 i 375 px, w tym Ustawienia |
| CI na GitHubie, chmura, podgląd | NOT RUN | bez pusha |

## P0.14 testy końcowe (lokalnie), 2026-12-05, gałąź `feature/p0-14-acceptance`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 123/123 |
| Testy bazy (pgTAP) | PASS | 234/234 |
| Integracyjne | PASS | 44/44 |
| E2E | PASS | 65/65 |
| Bardzo długi opis usterki na wydruku (150 wierszy) | PASS | 4 strony A4, obejrzane: wszystkie wiersze, usługi i podpisy; pierwsza strona kończy się po danych urządzenia |
| Kroki CI na świeżej kopii repozytorium i bazy (lokalnie, przed dodaniem testu wydruku) | PASS | unit 123, pgTAP 234, integracyjne 44, E2E 64 |
| Paczka przeglądarki bez kluczy serwisowych | PASS | 35 plików; kontrola wykrywa celowo podłożony napis |
| `npm audit` zależności produkcyjnych | PASS | 0 podatności |
| Przegląd bezpieczeństwa: 17/17 tabel z RLS, `anon` bez praw, funkcje `security definer` z pustym `search_path` i kontrolą administratora (wprost albo przez funkcję pomocniczą), `requireAdmin()` w akcjach i odczytach, rejestracja wyłączona, brak bucketów | PASS | zapytania do lokalnej bazy i przeszukanie `src/` |
| T29 kopia i odtworzenie, baza lokalna | PASS | 30/30 pozycji odcisku zgodnych |
| CI na GitHubie, pierwszy przebieg (commit `e6e6e4b`) | FAIL | wszystkie kroki przed E2E przeszły; E2E 64/65, nie przeszedł test skrótu Ctrl/Cmd+K |
| Poprawka testu skrótu: odtworzony błąd przy spowolnionych skryptach, potem PASS; cały zestaw lokalnie | PASS | E2E 65/65, lint, typy |
| CI na GitHubie po poprawce (commit `1b6d338`) | PASS | [przebieg 47583774494](https://github.com/JuriByQ/mamy-serwis/actions/runs/47583774494) |
| Vercel, wdrożenie gałęzi `feature/p0-14-acceptance` | PASS | status `success` |
| T28 wdrożenie zachowuje dane (podgląd na bazie Development) | PASS | przed i po: 1 klient, 2 zlecenia, 3 dokumenty, 1 raport, 0 prac, 1 przypisanie, 0 pomiarów, 11 migracji; kontrola spójności 0 |
| T29 kopia i odtworzenie, baza w chmurze | NOT RUN | pominięte decyzją właściciela 2026-12-06 |
| Ekrany w podglądzie po zalogowaniu, tylko odczyt (2026-12-06, wbudowana przeglądarka, sesja właściciela, baza Development) | PASS | 10 ekranów z menu 200; 2 zlecenia × 6 zakładek, karta klienta z historią, 3 dokumenty otwarte; nieznane zlecenie i adres 404; Ctrl/Cmd+K i wyszukanie numeru; pola przyjęcia dla laptopa, komputera i smartfona; przy 375 px 14 adresów bez poziomego przewijania |
| Zapisy w podglądzie po zalogowaniu (przyjęcie, status, raport, wpis, stoper, wydanie) i wydruk na papier/PDF | NOT RUN | przegląd nie zapisywał danych |
| Produkcja | NOT RUN |  |

Błąd znaleziony przy pierwszych próbach odtworzenia: baza odtworzona z samego zrzutu miała 126 uprawnień `anon` do tabel i 13 funkcji dla `anon`, bo nowy projekt Supabase nadaje je domyślnie, a zrzut ich nie cofa. Poprawka: `scripts/db-restore-prepare.sql` przed wczytaniem schematu.

### Testy akceptacyjne

| Testy | Wynik lokalny | Gdzie |
|---|---|---|
| T01–T03 logowanie, blokada bez sesji, brak rejestracji | PASS | E2E `auth`, integracyjne `auth` |
| T04–T06 klienci i wyszukiwanie | PASS | E2E `customers` |
| T07–T13 przyjęcie czterech typów, wiele usług, technik, kolejka | PASS | E2E `orders`, `workflow`, integracyjne `orders` |
| T14–T16, T26, T27 numeracja, równoległość, ponowienia | PASS | pgTAP `orders`, integracyjne `orders` |
| T17, T18, T32 historia i przejścia | PASS | E2E i pgTAP `workflow` |
| T19–T22 diagnostyka i dziennik pracy | PASS | E2E i pgTAP |
| T23–T25, T31 dokumenty | PASS | E2E, unit i pgTAP `documents` |
| T28 wdrożenie zachowuje dane | PASS na podglądzie (Development), produkcja NOT RUN | liczby wierszy w chmurze |
| T29 kopia i odtworzenie | PASS lokalnie, w chmurze NOT RUN | `scripts/db-restore-check.sh` |
| T30 anonim bez dostępu | PASS | integracyjne `data-api`, pgTAP `security` |

## Chmura Development, migracja P0.13, 2026-12-05

| Sprawdzenie | Wynik |
|---|---|
| Skrypt na jednorazowej bazie (10 wersji → 11), potem pgTAP 234/234; ponowne uruchomienie zatrzymane przez strażnika | PASS |
| Tekst w SQL Editorze zgodny z plikiem (SHA-256 bez białych znaków) | PASS |
| Zastosowanie w chmurze: wynik `OK`, 11 migracji | PASS |
| Kontrola spójności na danych w chmurze: 0 problemów | PASS |
| Skróty kolumn, polityk, funkcji, wyzwalaczy, praw zalogowanych i widoku takie jak na czystej bazie; `assign_technician` różni się tylko wcięciami | PASS |
| `anon` bez uprawnień do tabel i funkcji; role aplikacji bez dostępu do kontroli spójności; 0 tabel bez RLS | PASS |
| Dane właściciela bez zmian (1 klient, 2 zlecenia, 3 dokumenty, 1 raport, 1 przypisanie) | PASS |
| Security Advisor: 0 błędów, 13 oczekiwanych ostrzeżeń | PASS |
| Podgląd gałęzi odpowiada (ekran logowania) | PASS |
| Historia i karta klienta w podglądzie po zalogowaniu | PASS (2026-12-06, tylko odczyt) |

## P0.13 audyt i historia (lokalnie), 2026-12-05, gałąź `feature/p0-13-audit-history`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 123/123; nowe najpierw FAIL |
| Testy bazy (pgTAP) | PASS | 234/234; blokada czyszczenia, D27 i kontrola spójności najpierw FAIL; testy śladu audytu sprawdzają istniejące zachowanie i przeszły od razu |
| Czysta jednorazowa baza (11 migracji), kontrola spójności pusta | PASS | 234/234 |
| Integracyjne | PASS | 44/44 |
| E2E | PASS | 64/64; test historii wykrył błędną kolejność zdarzeń z jednej sekundy, poprawione |
| Historia i karta klienta przy 1100 i 390 px | PASS | bez przepełnienia i błędów strony |
| Wpis w logu serwera | PASS | `[servicedesk] change_order_status code=SD005` w lokalnym serwerze |
| Chmura, CI | NOT RUN |  |

## Chmura Development, migracja stopera, 2026-12-05

| Sprawdzenie | Wynik |
|---|---|
| Skrypt na jednorazowej bazie (9 wersji → 10), potem pgTAP 205/205; ponowne uruchomienie zatrzymane przez strażnika | PASS |
| Tekst w SQL Editorze zgodny z plikiem (SHA-256 bez białych znaków) | PASS |
| Zastosowanie w chmurze: wynik `OK`, 10 migracji | PASS |
| Skróty kolumn, polityk, funkcji, wyzwalaczy i praw zalogowanych takie jak na czystej bazie | PASS |
| `anon` bez uprawnień do tabel i funkcji; 0 tabel bez RLS; `order_list` z `security_invoker` | PASS |
| Dane właściciela na miejscu (1 klient, 2 zlecenia, 3 dokumenty, 1 raport) | PASS |
| Security Advisor: 0 błędów, 13 oczekiwanych ostrzeżeń | PASS |
| Podgląd gałęzi odpowiada (ekran logowania) | PASS |
| Stoper w podglądzie po zalogowaniu | NOT RUN |

## P0.12 stoper (lokalnie), 2026-12-05, gałąź `feature/p0-12-stopwatch`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 112/112; nowe najpierw FAIL |
| Testy bazy (pgTAP) | PASS | 205/205; nowe najpierw FAIL |
| Czysta jednorazowa baza (10 migracji) | PASS | 205/205 |
| Integracyjne | PASS | 44/44 |
| E2E | PASS | 63/63 |
| Stoper przy 1100 i 390 px | PASS | bez przepełnienia i błędów w konsoli |
| Chmura, CI | NOT RUN |  |

## Chmura Development, migracja P0.12, 2026-12-05

| Sprawdzenie | Wynik |
|---|---|
| Skrypt na jednorazowej bazie (8 wersji → 9), potem pgTAP 182/182; ponowne uruchomienie zatrzymane przez strażnika | PASS |
| Tekst w SQL Editorze zgodny z plikiem (SHA-256 bez białych znaków) | PASS |
| Zastosowanie w chmurze: wynik `OK`, 9 migracji (panel ostrzegł przed `drop function`; to zamierzona zamiana `issue_document`) | PASS |
| Skróty kolumn, polityk, funkcji, wyzwalaczy i praw zalogowanych takie jak na czystej bazie | PASS |
| `anon` bez uprawnień do tabel i funkcji; 0 tabel bez RLS; `order_list` z `security_invoker` | PASS |
| Dane właściciela na miejscu (1 klient, 2 zlecenia, 3 dokumenty, 1 raport) | PASS |
| Security Advisor: 0 błędów, 9 oczekiwanych ostrzeżeń | PASS |
| Podgląd gałęzi odpowiada (ekran logowania) | PASS |
| Dziennik pracy i wydruk w podglądzie po zalogowaniu | NOT RUN |

## P0.12 (lokalnie), 2026-12-05, gałąź `feature/p0-12-work-logs`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 110/110; nowe najpierw FAIL |
| Testy bazy (pgTAP) | PASS | 182/182; nowe najpierw FAIL |
| Czysta jednorazowa baza (9 migracji) | PASS | 182/182 |
| Integracyjne | PASS | 44/44 |
| E2E | PASS | 62/62 |
| Ekrany przy 1100 i 390 px | PASS | bez przepełnienia i błędów w konsoli |
| T21 wpis z autorem i datą, T22 korekta | PASS lokalnie |  |
| Chmura, CI | NOT RUN |  |

## Chmura Development, migracja P0.11, 2026-12-05

| Sprawdzenie | Wynik |
|---|---|
| Skrypt na jednorazowej bazie (7 wersji → 8), potem pgTAP 158/158; ponowne uruchomienie zatrzymane przez strażnika | PASS |
| Tekst w SQL Editorze zgodny z plikiem (SHA-256 bez białych znaków) | PASS |
| Zastosowanie w chmurze: wynik `OK`, 8 migracji | PASS |
| Skróty kolumn, polityk, funkcji, wyzwalaczy i praw zalogowanych takie jak na czystej bazie | PASS |
| `anon` bez uprawnień do tabel i funkcji; 0 tabel bez RLS; `order_list` z `security_invoker` | PASS |
| Dane właściciela zachowane (1 klient, 1 zlecenie, 2 dokumenty) | PASS |
| Security Advisor: 0 błędów, 8 oczekiwanych ostrzeżeń | PASS |
| Podgląd gałęzi odpowiada (ekran logowania) | PASS |
| Zapis raportu w podglądzie po zalogowaniu | NOT RUN |

## P0.11 (lokalnie), 2026-12-05, gałąź `feature/p0-11-diagnostics`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, build | PASS | kod 0 |
| Format | PASS | pierwszy przebieg zgłosił `playwright.config.ts`; po `prettier --write` czysto |
| Unit | PASS | 101/101 |
| Testy bazy (pgTAP) | PASS | 158/158 |
| Czysta baza od zera | PASS | wszystkie migracje, pgTAP 158/158 przez `psql` w kontenerze; stos usunięty |
| Integration | PASS | 44/44 |
| E2E (Chromium) | PASS | 60/60 |
| Widok 1100 px i 390 px | PASS | zakładka i lista, długi ciąg bez spacji; bez poziomego przewijania i błędów konsoli |
| Chmura, CI | NOT RUN | |

| Test | Wynik |
|---|---|
| T19 dodanie diagnostyki, T20 kolejne raporty bez nadpisywania | PASS lokalnie |

Testy unit i pgTAP były czerwone przed kodem; E2E napisano przed kodem, uruchomiono po nim.

## Chmura Development, migracja P0.10, 2026-12-05

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Plik migracji na jednorazowej bazie ze stanem P0.9 i klientem | PASS | zastosowany, ponowne uruchomienie odrzucone przez strażnika, pgTAP 140/140 |
| Tekst w edytorze Supabase przed uruchomieniem | PASS | skrót SHA-256 (bez białych znaków) zgodny z plikiem |
| Migracja w chmurze | PASS | 7 wersji w `supabase_migrations.schema_migrations` |
| Zgodność schematu z czystą bazą z repozytorium | PASS | identyczne skróty kolumn, polityk, 18 funkcji, 38 wyzwalaczy i praw `authenticated` |
| Dostęp `anon`, RLS | PASS | 0 uprawnień, 0 tabel bez RLS |
| Dane | PASS | nadal 1 klient, 1 zlecenie, 4 pracowników, 4 usługi |
| Security Advisor | PASS z uwagami | 0 błędów, 7 ostrzeżeń (`SECURITY.md`) |
| Podgląd gałęzi na Vercelu | PASS | zgłoszone przez właściciela po zalogowaniu: „działa” (nie podano, które ekrany) |
| pgTAP w chmurze, próby przez Data API | NOT RUN | |

## P0.10 (lokalnie), 2026-12-05, gałąź `feature/p0-10-documents`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 95/95 |
| Testy bazy (pgTAP) | PASS | 140/140 |
| Czysta baza od zera | PASS | wszystkie migracje, pgTAP 140/140 przez `psql` w kontenerze; stos usunięty |
| Integration | PASS | 44/44 |
| E2E (Chromium) | PASS | 58/58; pierwszy przebieg 55/58, bo trzy nowe testy nie wybierały usługi |
| Wydruk A4 | PASS | przyjęcie i wydanie: po jednej stronie dla typowego zlecenia, obejrzane jako PDF z Chromium; bardzo długie teksty i prawdziwa drukarka: NOT RUN |
| Widok 390 px | PASS | kontrola, wydanie, dokument bez poziomego przewijania; brak błędów konsoli |
| Chmura, CI | NOT RUN | |

| Test | Wynik |
|---|---|
| T23 wydruk przyjęcia, T24 wydruk wydania, T25 niezmienność po zmianie klienta, T31 zwrot po anulowaniu | PASS lokalnie |

Testy unit i pgTAP były czerwone przed kodem; E2E napisano przed kodem, uruchomiono po nim.

## Chmura Development `mamy-serwis`, 2026-12-05 (po migracjach)

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| Plik z 6 migracjami na pustej jednorazowej bazie | PASS | pgTAP 110/110, ponowne uruchomienie odrzucone |
| Migracje w chmurze | PASS | 6 wersji w `supabase_migrations.schema_migrations` |
| Zgodność schematu z lokalnym | PASS | identyczne skróty kolumn, polityk, treści 13 funkcji, 30 wyzwalaczy i praw `authenticated` |
| Dostęp `anon` | PASS | 0 uprawnień do tabel i funkcji aplikacji (zapytanie do katalogu) |
| Dane startowe | PASS | 4 pracowników, 4 usługi, 0 zleceń |
| Ustawienia Auth | PASS | po przeładowaniu panelu: rejestracja i anonimowi wyłączeni, hasło min. 12 |
| Security Advisor | PASS z uwagami | 0 błędów, 3 zamierzone ostrzeżenia (`SECURITY.md`) |
| Logowanie administratora w podglądzie Vercel | PASS | zgłoszone przez właściciela: widzi Dashboard |
| pgTAP w chmurze, próby przez Data API, przyjęcie zlecenia w chmurze | NOT RUN | |

## P0.9 (lokalnie), 2026-12-05, gałąź `feature/p0-9-queues`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 85/85 |
| Testy bazy (pgTAP) | PASS | 110/110 |
| Czysta baza od zera | PASS | wszystkie migracje, pgTAP 110/110 przez `psql` w kontenerze; stos usunięty |
| Integration | PASS | 39/39 |
| E2E (Chromium) | PASS | 53/53 |
| Widok 1100 px i 390 px | PASS | panel, lista, kolejki, zlecenie, historia; bez poziomego przewijania i błędów konsoli |
| Baza Development w chmurze, CI | NOT RUN | |

| Test | Wynik |
|---|---|
| T13 kolejka nieprzypisanych, T17 historia technika, T18 historia statusów | PASS lokalnie |
| T32 przejścia statusów | PASS lokalnie (pełna tabela 11×11 na bazie) |

Testy unit i pgTAP były czerwone przed kodem; E2E napisano przed kodem, uruchomiono po nim. Testy integracyjne statusów dopisano po funkcjach.

## P0.8 (lokalnie), 2026-12-05, gałąź `feature/p0-8-intake`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 79/79 |
| Testy bazy (pgTAP) | PASS | 92/92 |
| Czysta baza od zera | PASS | pięć migracji, pgTAP 92/92 przez `psql` w kontenerze, porty `573xx` (`56322` był zajęty); stos usunięty |
| Integration | PASS | 33/33 |
| E2E (Chromium) | PASS | 48/48 |
| Widok 1100 px i 390 px | PASS | zapis zlecenia z ekranu; poprawione łamanie numeru i wiersz sumy |
| Baza Development w chmurze, CI | NOT RUN | |

| Test | Wynik |
|---|---|
| T07–T10 zlecenie każdego typu | PASS lokalnie w przeglądarce |
| T11 wiele usług, T12 osobny technik, T13 bez technika | PASS lokalnie w przeglądarce (kolejka nieprzypisanych w P0.9) |

Testy unit i pgTAP były czerwone przed kodem; E2E napisano przed kodem, uruchomiono po nim.

## P0.7 (lokalnie), 2026-12-05, gałąź `feature/p0-7-orders`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 66/66 |
| Testy bazy (pgTAP) | PASS | 88/88 |
| Czysta baza od zera | PASS | cztery migracje, pgTAP 88/88 przez `psql` w kontenerze; stos usunięty |
| Integration | PASS | 33/33 |
| E2E (Chromium) | PASS | 40/40 |
| Baza Development w chmurze, CI | NOT RUN | |

| Test | Wynik |
|---|---|
| T14 poprawna numeracja | PASS lokalnie (pgTAP) |
| T15 równoczesne zapisy | PASS lokalnie: 50 równoległych wywołań, 50 różnych numerów |
| T16 ponowienie bez duplikatu | PASS lokalnie: także 10 równoległych ponowień |
| T26 anulowanie nie zwalnia numeru | PASS lokalnie (status ustawiony wprost; funkcja statusów w P0.9) |
| T27 nowy miesiąc | PASS lokalnie, czas zimowy i letni |
| T07–T13 | PASS lokalnie tylko na poziomie funkcji bazy; w przeglądarce NOT RUN (P0.8) |

Nowe testy bazy i API były czerwone przed migracją.

## P0.6 (lokalnie), 2026-12-05, gałąź `feature/p0-6-devices-services`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 66/66 |
| Testy bazy (pgTAP) | PASS | 64/64 |
| Czysta baza od zera | PASS | trzy migracje, pgTAP 64/64 przez `psql` w kontenerze; stos usunięty |
| Integration | PASS | 23/23, w tym zapis i odczyt urządzenia każdego z czterech typów (transakcja wycofana) |
| E2E (Chromium) | PASS | 40/40 po poprawce testu; pierwszy przebieg 39/40, bo test nie wybierał typu urządzenia |
| Widok 1100 px i 390 px | PASS | formularz składania komputera, brak poziomego przewijania i błędów w konsoli |
| Baza Development w chmurze, CI | NOT RUN | |

T07–T12 (tworzenie zleceń, wiele usług, osobny technik): NOT RUN, wymagają P0.7 i P0.8. Testy unit, integration i pgTAP były czerwone przed kodem; E2E napisano przed kodem, uruchomiono po nim.

## P0.5 (lokalnie), 2026-12-05, gałąź `feature/p0-5-customers`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 40/40 |
| Testy bazy (pgTAP) | PASS | 53/53 |
| Czysta baza od zera | PASS | obie migracje, pgTAP 53/53 przez `psql` w kontenerze; stos usunięty |
| Integration | PASS | 18/18 |
| E2E (Chromium) | PASS | 36/36 |
| Widok 1100 px i 390 px | PASS | zrzuty listy, ostrzeżenia o numerze i ustawień; brak poziomego przewijania i błędów w konsoli |
| Baza Development w chmurze, CI | NOT RUN | |

| Test | Wynik |
|---|---|
| T04 dodanie klienta | PASS lokalnie |
| T05 wyszukiwanie po telefonie | PASS lokalnie |
| T06 ponowne użycie klienta bez duplikatu | PASS lokalnie na poziomie bazy klientów; do powtórzenia w formularzu zlecenia (P0.8) |

Testy unit (brak modułu) i pgTAP (8 z 10 porażek) były czerwone przed kodem. Testy E2E napisano przed kodem, ale nie uruchomiono ich wtedy.

## P0.4 (lokalnie), 2026-12-05, gałąź `feature/p0-4-schema`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 15/15 |
| Testy bazy (pgTAP) | PASS | 43/43 |
| Czysta baza od zera | PASS | osobny stos `mamy-serwis-clean`: migracja zastosowana przy starcie, 13 tabel, pgTAP 43/43; stos usunięty |
| Integration (lokalny Supabase) | PASS | 18/18 |
| E2E (Chromium) | PASS | 30/30 |
| Security | PASS lokalnie w zakresie P0.4 | RLS, uprawnienia, niezmienność, audyt |
| Baza Development w chmurze | NOT RUN | migracji tam nie stosowano |
| CI | NOT RUN | P0.2 |

T30 (anonim nie ma dostępu do danych): PASS lokalnie dla 13 tabel przez Data API i dla funkcji aplikacji w pgTAP. Do powtórzenia po P0.10 dla nowych tabel i w chmurze.

Przed migracją testy były czerwone (pgTAP bez tabel; integration 16 porażek z 18). Na czystym stosie `supabase test db` nie widział plików z katalogu tymczasowego, więc te same pliki puszczono przez `psql` w kontenerze bazy.

## P0.3 (lokalnie), 2026-12-05, gałąź `feature/p0-3-auth`

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript, lint, format, build | PASS | kod 0 |
| Unit | PASS | 15/15 |
| Integration (lokalny Supabase) | PASS | 2/2 |
| E2E (Chromium) | PASS | 30/30; ostrzeżenia serwera pochodzą z testu zepsutego ciasteczka |
| Security | PARTIAL | testy dostępu w E2E, `npm audit` 0, brak klucza serwisowego w `src/` i `.next/static`; brak jeszcze tabel i RLS |
| CI | NOT RUN | P0.2 |

| Test | Wynik |
|---|---|
| T01 logowanie administratora | PASS lokalnie |
| T02 dostęp bez logowania zablokowany | PASS lokalnie |
| T03 samodzielnie założone konto nie ma roli i niczego nie widzi (rejestracja włączona od 2026-12-06) | PASS lokalnie |
| T04–T32 | NOT RUN |

Wszystkie powyższe do powtórzenia na środowisku w chmurze. Przed implementacją testy unit (brak modułu) i E2E logowania (17/17 porażek) były czerwone. T03 zależy od konfiguracji i przeszedł od pierwszego uruchomienia.

## P0.1, 2026-12-05 (lokalnie, macOS, Node 22.23.4)

| Sprawdzenie | Wynik | Dowód |
|---|---|---|
| TypeScript (`npm run typecheck`) | PASS | kod 0 |
| Lint (`npm run lint`) | PASS | kod 0 |
| Format (`npm run format:check`) | PASS | kod 0 |
| Unit (`npm run test`) | PASS | 9/9 |
| Build (`npm run build`) | PASS | kod 0 |
| E2E (`npm run e2e`, Chromium) | PASS | 13/13 |
| Integration | NOT RUN | nie ma jeszcze czego integrować |
| Security | NOT RUN | `npm audit`: 0 podatności; brak logowania i bazy |
| CI | NOT RUN | P0.2 |

Testy napisane przed kodem i widziane jako nieprzechodzące: unit (brak modułu `navigation`), E2E (13/13 porażek na szablonie).

## Testy akceptacyjne T01–T32

Wszystkie: NOT RUN.

## Rejestracja i zatwierdzanie kont (lokalnie, 2026-12-06)

| Obszar | Wynik | Dowód |
| --- | --- | --- |
| Baza: lista kont, zatwierdzanie, uprawnienia | PASS | pgTAP `accounts.test.sql` (23), razem 379 |
| Schemat formularza rejestracji | PASS | jednostkowe `register.test.ts`, razem 233 |
| Konto bez roli: brak danych i funkcji administratora | PASS | integracyjne `auth` T03, razem 53 |
| Rejestracja → odmowa bez roli → wybór z listy → logowanie → odłączenie | PASS | E2E `roles.spec.ts`, razem 107 |

## Notatki serwisu U4/E2a (lokalnie, 2026-12-06)

| Obszar | Wynik | Dowód |
| --- | --- | --- |
| Punkty notatek i wybór do kopii dokumentu (baza) | PASS | pgTAP `note-points.test.sql`, `note-print.test.sql`, razem 379 |
| `activePoints`, `noteDraft`, `sameNote`, `readPrint`, sekcja „Notatki serwisu”, zdarzenia w „Przebiegu” | PASS | jednostkowe, razem 244 |
| Enter, pusty Enter, IME, kolejność, błąd sieci bez duplikatu, wycofanie, szkic i limit 4000 znaków | PASS | E2E `notes.spec.ts` |
| Filtr „Notatki”, zamknięte zlecenie tylko do odczytu | PASS | E2E `notes.spec.ts` |
| Zwrot z jedną z dwóch notatek, nowa wersja pamięta wybór, 40 punktów na co najmniej 2 stronach PDF | PASS | E2E `notes.spec.ts`, razem 113 |
| Porównanie z makietą przy 1280 i 375 px, wydruk A4 na oko | NIE WYKONANO | do obejrzenia przez właściciela |

## Usuwanie logiczne i edycja E4 (lokalnie, 2026-12-06)

| Obszar | Wynik | Dowód |
| --- | --- | --- |
| Uprawnienia, powód, blokada przy trwającym pomiarze, znikanie z list i wyszukiwarki, zamrożenie usuniętego, widoczność dla pracownika, przywrócenie, historia usunięć, audyt | PASS | pgTAP `order-deletion.test.sql` (28), razem 475 |
| Tabela historii usunięć niedostępna anonimowo | PASS | integracyjne, razem 57 |
| Edycja terminu, priorytetu i urządzenia; usunięcie z powodem, widok „Usunięte”, przywrócenie | PASS | E2E `deletion.spec.ts`, razem 118 |
| `notes.spec.ts` (wydruk wielostronicowy) | PASS po poprawce testu | test szedł dalej, zanim kolejka zapisała wszystkie 40 punktów; dodano oczekiwanie na koniec zapisu |
| Oglądowa ocena układu przy 1280 i 375 px | NIE WYKONANO | do obejrzenia przez właściciela |

## Szablony E3 (lokalnie, 2026-12-06)

| Obszar | Wynik | Dowód |
| --- | --- | --- |
| Zawartość początkowa, zapis i edycja przez pracownika, walidacje, widoczność a kategoria, wyłączanie, brak usuwania, konto bez roli, audyt | PASS | pgTAP `templates.test.sql` (23), razem 447 |
| Filtrowanie wybieraka, pole dla klienta tylko z szablonami „dla klienta”, wstawianie kopii z limitem | PASS | jednostkowe `templates.test.ts`, razem 255 |
| Tabele szablonów niedostępne anonimowo | PASS | integracyjne, razem 56 |
| Zarządzanie w Ustawieniach, wybierak w komunikacie dla klienta i w notatce, pracownik widzi tylko Szablony | PASS | E2E `templates.spec.ts`, `roles.spec.ts`, razem 117 |
| Oglądowa ocena układu przy 1280 i 375 px | NIE WYKONANO | do obejrzenia przez właściciela |

## Komunikaty dla klienta E2b (lokalnie, 2026-12-06)

| Obszar | Wynik | Dowód |
| --- | --- | --- |
| Szkic, publikacja, poprawka, wycofanie, wybór na wydruk, D37, uprawnienia, audyt | PASS | pgTAP `customer-messages.test.sql` (44), razem 424 |
| Stany i lista komunikatów, zdarzenia „Przebiegu”, `readPrint` | PASS | jednostkowe, razem 250 |
| Obieg w panelu, filtr „Klient”, wydruk zwrotu z wybranym komunikatem i powodem dla klienta | PASS | E2E `messages.spec.ts`, razem 115 |
| Oglądowa ocena układu przy 1280 i 375 px | NIE WYKONANO | do obejrzenia przez właściciela |

## Domknięcie starszych spraw (lokalnie, 2026-12-06)

| Obszar | Wynik | Dowód |
| --- | --- | --- |
| Wydanie sprzętu jako własny profil (D34), admin jako dowolny | PASS | pgTAP `release-performer.test.sql` (5), razem 480 |
| Listy aktywności, dokumenty i liczniki klienta pomijają usunięte zlecenia, pracownik nie dostaje pustego odnośnika | PASS | E2E, razem 119 |
| Ekrany Dziś, Zlecenia, zlecenie, Ustawienia, nowe zlecenie przy 1280 i 375 px: brak przepełnienia poziomego, konsola bez błędów i ostrzeżeń | PASS | zrzuty i skrypt Playwright na bazie lokalnej |
| Błąd `key` (dwa sąsiednie elementy z tym samym kluczem) na ekranie zlecenia z etapu U2 | naprawiony | konsola przeglądarki, przed i po |
| Porównanie piksel w piksel z makietą oraz wydruk A4 na oko | NIE WYKONANO | do obejrzenia przez właściciela |

## Poprawka dokumentów klienta E9a, D41 (lokalnie, 2026-12-07)

Baza lokalna odtworzona od zera (`supabase db reset --local`), konta testowe, build, potem testy.

| Poziom | Wynik |
|---|---|
| pgTAP | 617 PASS (28 plików, w tym nowy `document-privacy.test.sql`: 30) |
| Testy jednostkowe | 292 PASS (27 plików) |
| Testy integracyjne | 61 PASS |
| E2E | 126 PASS |
| Lint, TypeScript, build | bez błędów |

Nowe dowody (zawartość kopii w bazie, nie tylko widoczność): `devices.notes`, `quality_checks.notes`, `order_releases.notes` i autor kontroli nie trafiają do kopii; wpisy dziennika, objawy, testy i uwagi diagnozy, punkty notatek i szkice nie trafiają bez zaznaczenia; szkic, wycofany i obcy komunikat są odrzucane przez RPC (`SD002`); wybrany komunikat jest w kopii dokładnie w zatwierdzonej postaci; zmiana danych źródłowych po wydaniu nie zmienia kopii, a kopii nie da się przepisać; strażnik odrzuca nowy dokument z kluczami wewnętrznymi; pracownik nie wstawia dokumentów bezpośrednio; test jednostkowy sprawdza, że starsza kopia z uwagami jest rzutowana na pola publiczne; E2E sprawdza, że uwagi z kontroli i wydania oraz autor kontroli nie pojawiają się na kartce wydania.

Migracja w chmurze: patrz wpis „Wdrożenie D41 w chmurze” niżej. Nie sprawdzono: wydruku historycznych dokumentów z prawdziwych danych.

## Wdrożenie D41 w chmurze (2026-12-07)

| Kontrola | Wynik |
|---|---|
| Kopia przed zmianą i odtworzenie próbne | PASS, 39 pozycji zgodnych, niespójności 0 |
| Plan migracji (dry-run) | dokładnie `20261207000000_document_privacy.sql` |
| Historia migracji po wdrożeniu | 26 pozycji |
| Tabele bez RLS | 0 z 26 |
| Uprawnienia anon do tabel i funkcji | 0 i 0 |
| Widok `order_list` | `security_invoker=true` |
| Dane po wdrożeniu | bez zmian (4 pracowników, 4 usługi, 2 zlecenia, 1 konto) |

Nie sprawdzono: wydruku istniejących dokumentów produkcyjnych w przeglądarce (do przejścia przez właściciela).

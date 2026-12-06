# mamyserwis (ServiceDesk 2.0)

Aplikacja webowa do prowadzenia małego serwisu komputerowego i telefonów: od przyjęcia urządzenia, przez diagnozę, naprawę i kontrolę jakości, po wydanie klientowi z wydrukiem. Interfejs jest po polsku, a wszystkie daty i numeracja liczą się w strefie `Europe/Warsaw`.

To prywatne narzędzie jednego serwisu (kilku pracowników i administrator), a nie produkt dla wielu firm. Ta decyzja tłumaczy wiele rozwiązań opisanych niżej: jedna baza, brak portalu klienta, role `admin` i `employee`, wydruk zamiast archiwum PDF.

> **Stan (2026-12-06):** etapy P0.1–P0.13, przebudowa interfejsu U1–U4 i całe rozszerzenie E1a–E9 są w `main` i wdrożone na Vercel. Baza w chmurze ma wszystkie 25 migracji, a kopia i odtworzenie (T29) oraz wdrożenie migracji (T28) mają wynik PASS. Przed pracą na danych prawdziwych klientów zostają decyzje właściciela: D8 (treść warunków przyjęcia). Okres przechowywania danych (D17) to 1 rok. Szczegóły: [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) i [`TEST_REPORT.md`](TEST_REPORT.md).

## Spis treści

- [Co potrafi aplikacja](#co-potrafi-aplikacja)
- [Jak wygląda praca ze zleceniem](#jak-wygląda-praca-ze-zleceniem)
- [Role i dostęp](#role-i-dostęp)
- [Dlaczego tak to zbudowano](#dlaczego-tak-to-zbudowano)
- [Technologie](#technologie)
- [Wymagania i uruchomienie](#wymagania-i-uruchomienie)
- [Zmienne środowiskowe](#zmienne-środowiskowe)
- [Testy i sprawdzenia](#testy-i-sprawdzenia)
- [CI](#ci)
- [Środowiska i wdrożenie](#środowiska-i-wdrożenie)
- [Kopia i odtworzenie bazy](#kopia-i-odtworzenie-bazy)
- [Mapa dokumentacji](#mapa-dokumentacji)

## Co potrafi aplikacja

Pełny opis każdej funkcji, jej reguł i uzasadnienia jest w [`docs/FUNKCJE.md`](docs/FUNKCJE.md). Tu skrót.

| Obszar | Co daje |
|---|---|
| **Dziś** | Cztery liczniki (Po terminie, Bez technika, Do odbioru, Otwarte), listy „Wymaga reakcji” i „W toku”, liczba zleceń przyjętych dziś i w miesiącu, odnośnik do statystyk. |
| **Zlecenia** | Widoki zapisane w adresie (np. Po terminie, Bez technika, Diagnostyka, Do odbioru), tryby Lista, Według techników i Aktywność, wyszukiwarka po numerze, kliencie, telefonie i numerze seryjnym, usunięte zlecenia dla admina. |
| **Przyjęcie** | Czterokrokowy formularz (Klient, Urządzenie, Usterka i usługi, Podsumowanie) z wyszukiwaniem klienta w trakcie pisania, ochroną przed podwójnym zapisem i numerem nadawanym w bazie. |
| **Ekran zlecenia** | Pasek etapów, usterka z jednym głównym przyciskiem, „+ Dodaj wpis”, „Przebieg” z filtrami, podsumowanie realizacji, stoper, czasy SLA, komunikaty dla klienta i dokumenty z boku. |
| **Statusy** | Jedenaście statusów z dozwolonymi przejściami pilnowanymi w bazie, notatką tam, gdzie jest obowiązkowa, i pełną historią. |
| **Diagnostyka i praca** | Raporty diagnostyczne, dziennik pracy z korektami, notatki punktowe przy czynnościach, szablony tekstów. |
| **Stoper** | Jeden trwający pomiar na technika, sesje i odcinki pracy, kilku techników na jednym zleceniu, uzasadnienie zmiany zmierzonego czasu. |
| **SLA** | Znacznik w nagłówku, pauzy przy oczekiwaniu na klienta lub części, trzy czasy osobno (kalendarzowy, pracy, SLA), limity godzinowe ustawiane przez admina. |
| **Kontrola jakości i wydanie** | Czteropunktowa kontrola, wydanie i zwrot sprzętu, dokumenty A4 (potwierdzenie przyjęcia i wydania) budowane z zapisanego zdjęcia danych. |
| **Komunikaty dla klienta** | Własna sekcja: szkic, publikacja, wycofanie, poprawki; tylko opublikowane można wybrać na wydruk. |
| **Klienci** | Baza klientów z historią zmian, wspólny numer telefonu bez wymuszonego łączenia, anonimizacja (RODO) przez admina. |
| **Statystyki** | Średnie czasy SLA, nakład pracy i czas kalendarzowy według priorytetu, praca techników, przekroczenia limitów; widoczne także dla pracownika. |
| **Ustawienia** | Pracownicy, konta, katalog usług, szablony, limity SLA (admin zmienia, pracownik czyta). |
| **Konta** | Samodzielna rejestracja z potwierdzeniem e-maila, dostęp dopiero po nadaniu roli przez administratora. |

## Jak wygląda praca ze zleceniem

```text
Przyjęte → Oczekuje na diagnostykę → W diagnostyce ─┬→ Oczekuje na decyzję klienta ─┐
                                                    ├→ Oczekuje na części ──────────┤
                                                    └→ W realizacji ←───────────────┘
W realizacji → Kontrola jakości → Gotowe do odbioru → Wydane klientowi
Anulowane: z każdego statusu przed „Gotowe do odbioru”.
Naprawa nieopłacalna: z diagnostyki albo z oczekiwania na decyzję klienta.
```

1. **Przyjęcie.** Pracownik wyszukuje klienta albo zakłada nowego, wybiera typ urządzenia (laptop, komputer stacjonarny, karta graficzna, smartfon), zaznacza uszkodzenia i akcesoria, opisuje usterkę, wybiera usługi (przy składaniu komputera dodaje listę części z cenami) i zapisuje. Numer zlecenia nadaje baza, a podwójne kliknięcie nie tworzy drugiego zlecenia. Można od razu wydrukować potwierdzenie przyjęcia.
2. **Diagnoza.** Technik zapisuje raport (obowiązkowe są tylko technik i wynik). Gdy ostatni raport mówi „Nie stwierdzono usterki”, można przejść od razu do kontroli jakości.
3. **Praca.** Czas mierzy stoper per technik i czynność, a efekt trafia do dziennika pracy. Notatki punktowe zbierają ustalenia i można je przekazać na wydruk. Szablony skracają pisanie powtarzalnych tekstów.
4. **Oczekiwanie.** Status „Oczekuje na decyzję klienta” lub „na części” wstrzymuje zegar SLA, a pauza zostaje w historii.
5. **Kontrola jakości.** Cztery punkty muszą być zaliczone: usterka sprawdzona, urządzenie przetestowane, akcesoria kompletne, polityka danych dotrzymana. Niezaliczona kontrola cofa zlecenie do realizacji.
6. **Wydanie.** Zapisuje, kto wydał, kto odebrał, jakie akcesoria wróciły i co z dziennika oraz diagnozy ma trafić na wydruk. Powstaje potwierdzenie wydania. Anulowane i nieopłacalne zlecenia kończą się zwrotem sprzętu z powodem czytelnym dla klienta.

## Role i dostęp

| Kto | Co może |
|---|---|
| **Administrator** | Wszystko: Ustawienia, pracownicy i konta, katalog usług, limity SLA, kategorie szablonów, usuwanie i przywracanie zleceń, anonimizacja klienta, pełny audyt, wykonanie wpisu jako dowolna osoba. |
| **Pracownik** | Zlecenia, klienci, statusy, technicy, dokumenty, diagnostyka, praca, kontrola, stoper, komunikaty, szablony, statystyki, limity SLA tylko do odczytu. Diagnozę, pracę, kontrolę, stoper i wydanie zapisuje wyłącznie jako własny profil. Nie czyta pełnego audytu ani nie zmienia Ustawień. |
| **Konto bez roli** | Po rejestracji niczego nie widzi, a logowanie od razu je wylogowuje. Rolę nadaje administrator. |

Rola jest czytana wyłącznie z `app_metadata`, bo `user_metadata` użytkownik mógłby zmienić sam. Granicą bezpieczeństwa są polityki RLS w bazie, a nie interfejs. Szczegóły w [`SECURITY.md`](SECURITY.md).

## Dlaczego tak to zbudowano

Skrót najważniejszych wyborów; pełne uzasadnienia są w [`docs/DECYZJE.md`](docs/DECYZJE.md).

- **Logika w bazie, nie w interfejsie.** Przejścia statusów, numeracja, kontrola jakości, wydanie, pauzy SLA, jeden trwający pomiar na technika i anonimizacja są funkcjami lub wyzwalaczami Postgresa. Dzięki temu dwie karty przeglądarki, ponowienie po utracie sieci czy błąd w interfejsie nie mogą złamać reguł.
- **Historia jest dopisywana, nie poprawiana.** Wpisy dziennika, raporty, kontrole, wydania i dokumenty są tylko do dopisywania; poprawka to nowy wpis powiązany ze starym. Dzięki temu zawsze wiadomo, kto, kiedy i co zapisał.
- **Dokument to zdjęcie danych.** Wydruk powstaje z kopii danych zapisanej w momencie wystawienia, więc późniejsza zmiana klienta czy zlecenia nie zmienia dokumentu, który klient już dostał.
- **Wydruk HTML zamiast archiwum PDF.** Serwis jest jeden i drukuje z przeglądarki; archiwum PDF byłoby drugim źródłem prawdy do utrzymania.
- **Modularny monolit.** Jedna aplikacja Next.js z modułami w `src/modules/`, bez mikroserwisów: mała ekipa, jedna baza, prostsze wdrożenie.
- **Odporność na brak migracji.** Odczyty nowych tabel (statystyki, sesje, SLA) zwracają puste wyniki, gdy migracji jeszcze nie ma, więc kod i baza mogą być wdrażane w różnej kolejności bez „białego ekranu”.
- **Testy na wszystkich warstwach.** Reguły bazy mają testy pgTAP, logika testy jednostkowe, kontrakty API testy integracyjne, a ścieżki użytkownika testy w przeglądarce.

## Technologie

| Warstwa | Wybór |
|---|---|
| Aplikacja | Next.js 16 (App Router, `proxy.ts`), React 19, TypeScript 6 |
| Interfejs | Tailwind CSS 4, komponenty shadcn na bazie Base UI, własne klasy `sd-*` |
| Walidacja | Zod 4 |
| Dane i logowanie | Supabase (Postgres z RLS, Auth), `@supabase/ssr` |
| Testy | Vitest (jednostkowe i integracyjne), pgTAP (baza), Playwright (przeglądarka) |
| Hosting | Vercel (aplikacja), Supabase w chmurze (baza i logowanie) |
| CI | GitHub Actions |

Ta wersja Next.js ma zmiany względem starszych; reguły dla agentów są w [`AGENTS.md`](AGENTS.md).

## Wymagania i uruchomienie

Node.js 22.12 lub nowszy, npm, Docker i Supabase CLI.

```bash
npm install
```

```bash
supabase start
```

```bash
npm run db:test-users
```

```bash
npm run dev
```

`db:test-users` tworzy `.env.local` i lokalne konta testowe; e-mail i hasło administratora są w `tests/fixtures/local-users.local.json` (poza gitem). Skrypt odmawia pracy na adresie innym niż lokalny. Lokalna baza ma w tym projekcie porty `553xx` (API `55321`, baza `55322`).

## Zmienne środowiskowe

| Zmienna | Znaczenie |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | adres projektu Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | klucz publiczny (publishable); jedyny klucz, który trafia do przeglądarki |

Klucza serwisowego aplikacja nie używa i nie ma go w paczce przeglądarki; pilnuje tego `scripts/check-bundle.mjs`. Wzór pliku: `.env.example`.

## Testy i sprawdzenia

| Polecenie | Co robi |
|---|---|
| `npm run typecheck` | typy tras i TypeScript |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier |
| `npm run test` | testy jednostkowe (Vitest) |
| `npm run test:db` | testy bazy (pgTAP), w tym strażnik strukturalny bezpieczeństwa |
| `npm run test:integration` | testy API na lokalnym Supabase |
| `npm run build` | build produkcyjny |
| `npm run e2e` | testy w przeglądarce (Playwright), po `npm run build` |

Przy pierwszym uruchomieniu testów w przeglądarce: `npx playwright install chromium`. Testy w przeglądarce działają równolegle na wspólnej bazie, więc testy stopera używają różnych techników (jeden trwający pomiar na technika).

Ostatni pełny przebieg na bazie odtworzonej od zera: pgTAP 587, jednostkowe 289, integracyjne 61, w przeglądarce 126, bez podatności w zależnościach. Wyniki etapami: [`TEST_REPORT.md`](TEST_REPORT.md).

## CI

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) przy każdym pushu i pull requeście: typy, lint, format, testy jednostkowe, audyt zależności, tymczasowa baza Supabase z migracjami od zera, testy bazy i integracyjne, build, kontrola paczki przeglądarki i testy w przeglądarce.

## Środowiska i wdrożenie

- **Aplikacja:** Vercel, projekt `mamy-serwis`, wdrażany z gałęzi `main`. Podglądy dla gałęzi łączą się z tą samą bazą w chmurze, więc konto założone na podglądzie jest prawdziwe.
- **Baza i logowanie:** projekt Supabase `ggtgmkumhxteorjnngia` (`eu-west-1`) z wszystkimi migracjami. Rejestracja i potwierdzanie e-maila są włączone, adres witryny to `https://mamy-serwis.vercel.app`.
- **Migracje do chmury:** `bash scripts/cloud-db-push.sh` najpierw pokazuje plan bez zmian, a zastosowanie wymaga wpisania `TAK`. Hasło bazy wpisuje właściciel w terminalu. Przed każdą migracją w chmurze robi się kopię z odtworzeniem.

## Kopia i odtworzenie bazy

Kopia chmurowej bazy (hasło wpisuje się w terminalu; wymaga Dockera i `supabase start`):

```bash
scripts/cloud-backup.sh
```

Kopia trafia do `~/ServiceDesk-kopie/`, poza repozytorium, i od razu jest odtwarzana w jednorazowej lokalnej bazie, która potem znika. Wynik `ODTWORZENIE POPRAWNE` oznacza zgodne liczby wierszy, uprawnienia, funkcje, polityki, wyzwalacze i spójność. Pliki zawierają dane osobowe i skróty haseł i nie są dodatkowo szyfrowane. Skrypt odtwarzania pomija wewnętrzne wskazówki platformy Supabase (`pg_attver`) i puste bloki danych, których starszy lokalny stos nie zna.

Odtworzenie po utracie danych, do **nowego, pustego** projektu Supabase (nigdy na działający bez osobnej decyzji), w jednej transakcji, w tej kolejności:

1. `scripts/db-restore-prepare.sql` (bez tego odtworzona baza byłaby otwarta dla `anon`),
2. `schema.sql`, `history_schema.sql` z kopii,
3. `set session_replication_role = replica;`
4. `data.sql`, `history_data.sql` z kopii.

Potem `scripts/db-state.sql` ma dać to samo co `state.txt` z kopii. W nowym projekcie trzeba jeszcze ustawić Auth (rejestracja z potwierdzeniem e-maila, hasło min. 12 znaków) i nowe zmienne w Vercelu; wszyscy logują się od nowa. Kopia nie obejmuje Storage (aplikacja go nie używa) ani ustawień projektu.

## Mapa dokumentacji

| Dokument | Zawartość |
|---|---|
| [`docs/FUNKCJE.md`](docs/FUNKCJE.md) | dokładny opis funkcji, reguł i uzasadnień, moduł po module |
| [`docs/DECYZJE.md`](docs/DECYZJE.md) | dlaczego wybrano takie, a nie inne rozwiązania (techniczne i biznesowe) |
| [`docs/PLIKI.md`](docs/PLIKI.md) | opis katalogów i plików repozytorium |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | warstwy, przepływ danych i konwencje |
| [`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md) | tabele, widoki, funkcje i ograniczenia |
| [`SECURITY.md`](SECURITY.md) | dostęp, role, RLS, zapisy zdarzeń, wyniki przeglądu |
| [`TEST_REPORT.md`](TEST_REPORT.md) | wyniki testów etapami |
| [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) | etapy P0.1–P0.14 i tabela decyzji D1–D40 |
| [`IMPLEMENTATION_LOG.md`](IMPLEMENTATION_LOG.md) | dziennik prac etap po etapie |
| [`SERVICE_DESK_EXTENSIONS_PLAN.md`](SERVICE_DESK_EXTENSIONS_PLAN.md), [`SERVICEDESK_SPEC_ADDENDUM.md`](SERVICEDESK_SPEC_ADDENDUM.md), [`SERVICE_DESK_EXTENSIONS_AUDIT.md`](SERVICE_DESK_EXTENSIONS_AUDIT.md) | plan, specyfikacja i audyt rozszerzenia E1a–E9 |
| [`SERVICEDESK_ROADMAP.md`](SERVICEDESK_ROADMAP.md), [`AUDIT_REPORT.md`](AUDIT_REPORT.md), `docs/SERVICEDESK_PROMPT.md` | wyjściowa specyfikacja, audyt i prompt |

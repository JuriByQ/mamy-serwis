# ServiceDesk 2.0: plan realizacji

> **Dla wykonawcy:** to plan etapów. Przed rozpoczęciem każdego etapu powstaje jego szczegółowy plan zadań w `docs/superpowers/plans/` (superpowers:writing-plans), wykonywany metodą TDD.

**Cel:** działające i przetestowane MVP ServiceDesk 2.0.
**Architektura:** modularny monolit Next.js. Reguły wymagające spójności (numeracja, tworzenie, statusy, przypisania, wydanie) są funkcjami PostgreSQL, a Server Actions walidują dane i je wywołują.
**Stos:** Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, React Hook Form, Zod, Supabase (PostgreSQL, Auth, Storage), Vitest, Playwright, GitHub, Vercel.
**Specyfikacja:** `SERVICEDESK_ROADMAP.md` w wersji 1.1. **Stan wyjściowy:** `AUDIT_REPORT.md`.
**Rozszerzenie po P0.13:** `SERVICEDESK_SPEC_ADDENDUM.md`, `SERVICE_DESK_EXTENSIONS_AUDIT.md`, `SERVICE_DESK_EXTENSIONS_PLAN.md`.

**Aktualny etap (2026-12-06):** P0.1–P0.13 gotowe, nowy układ ekranów U1–U3 oraz E1a i E1b są w `main`. Na gałęzi `feature/e2-notes` (PR #4): rejestracja z zatwierdzaniem konta, notatki serwisu (E2a), komunikaty dla klienta (E2b), szablony (E3), usuwanie logiczne i edycja zlecenia (E4), domknięcie starszych spraw. Do odbioru P0.14 brakuje: kopii i odtworzenia w chmurze (T29), wdrożenia migracji E1a–E4 w chmurze po sprawdzonej kopii i zgodzie, D8 (treść) i okres przechowywania z D17 przed prawdziwymi klientami. E5 (SLA: pauzy, trzy czasy, limity widoczne dla pracownika) gotowe lokalnie. E6 (sesje stopera, jeden trwający pomiar na technika, uzasadnienie zmiany czasu) gotowe lokalnie. E7 (podsumowanie realizacji, odcinki pomiaru i usunięcie w Przebiegu) gotowe lokalnie. E8 (statystyki: SLA, nakład i praca techników, widoczne dla pracownika) gotowe lokalnie. E9 (testy końcowe lokalnie) wykonane: zostaje część P0.14 w chmurze (kopia T29, 14 migracji E1a–E8, D8, D17). D18 rozstrzygnięte: publiczne repozytorium `JuriByQ/mamy-serwis`.

## Zasady obowiązujące w każdym etapie

- Interfejs po polsku, strefa `Europe/Warsaw`.
- Numer: `serwis234628/YYYY/MM/xxxxx`, atomowy, niezmienny, licznik miesięczny, wymagany idempotency key.
- Jedno zlecenie to jedno urządzenie. 17 tabel docelowych (13 pierwotnych, `order_parts`, `quality_checks`, `order_releases`, `work_timers`), kolejne wymagają uzasadnienia i zgody.
- Użytek prywatny, bez odpłatnych usług: Vercel Hobby. Supabase na osobnym koncie.
- RLS na każdej tabeli, `anon` bez dostępu, rola admina tylko z `app_metadata`, `service_role` nigdy w przeglądarce.
- Haseł, PIN-ów i kodów blokady nie zapisujemy.
- Historia, diagnostyka, Work Logs i dokumenty: korekta to nowy wpis lub wersja.
- Bez zgody: reset bazy, usuwanie danych, migracji i gałęzi, force push, zmiany sekretów i produkcji, zakres spoza MVP.
- Nie dotykamy lokalnego ani chmurowego środowiska YoFit.
- Zamknięcie etapu: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` kończą się kodem 0, testy etapu przechodzą, `IMPLEMENTATION_LOG.md`, dokumentacja i status roadmapy są zaktualizowane, raport etapu z PASS, FAIL, NOT RUN lub BLOCKED.
- Etap nie jest zamknięty, dopóki poprzedni nie spełnia kryteriów. Wyjątek: część P0.2 w chmurze może czekać na nowe konto Supabase, a praca lokalna idzie dalej, tylko po Twojej zgodzie.

## Układ plików

| Ścieżka | Odpowiedzialność |
|---|---|
| `src/app/` | trasy i ekrany |
| `src/modules/<domena>/` | schematy Zod, akcje serwerowe, zapytania, komponenty domeny (`customers`, `employees`, `devices`, `services`, `orders`, `documents`, `diagnostics`, `worklogs`, `audit`, `dashboard`, `search`) |
| `src/lib/supabase/` | klienci serwerowy i przeglądarkowy |
| `src/lib/auth/` | `requireAdmin()` |
| `supabase/migrations/` | migracje SQL |
| `supabase/tests/` | testy pgTAP: RLS, uprawnienia, funkcje |
| `tests/unit/`, `tests/integration/`, `e2e/` | Vitest i Playwright |

## Kluczowe kontrakty

- `create_service_order(p_idempotency_key uuid, p_payload jsonb) returns table(order_id uuid, order_number text)`: jedna transakcja. Blokada doradcza na kluczu, ten sam klucz z tymi samymi danymi zwraca to samo zlecenie, z innymi danymi daje błąd (zapisany skrót żądania).
- Licznik: `insert … on conflict (year, month) do update set last_value = monthly_counters.last_value + 1 returning`.
- Pomocnicza funkcja numeru przyjmuje czas jako argument i nie jest wystawiona przez API, żeby dało się testować zmianę miesiąca.
- `change_order_status(p_order_id uuid, p_expected_from order_status, p_to order_status, p_reason text)`: odrzuca przejście spoza listy i nieaktualny status.
- `assign_technician(p_order_id uuid, p_employee_id uuid)`: bieżące pole i historia zmieniane razem.
- Funkcje `SECURITY DEFINER`: `search_path = ''`, kontrola `auth.uid()` i roli, `REVOKE EXECUTE` od `public` i `anon`.

## Etapy

### P0.1 Bootstrap
- **Zadania:** `git init` z gałęziami `main` i `develop`, `.gitignore` przed pierwszym commitem, Next.js, TypeScript strict przypięty do `~6.0.3`, Tailwind, shadcn/ui, ESLint, Prettier, Vitest, Playwright, struktura katalogów, `.env.example`, `README.md`, `ARCHITECTURE.md`, polski layout z nawigacją.
- **Gotowe gdy:** typecheck, lint, test i build przechodzą, strona startowa otwiera się w przeglądarce.
- **Zależności i decyzje:** brak.

### P0.2 GitHub i Vercel
- **Zadania:** prywatne repozytorium, CI (typecheck, lint, testy, build, testy bazy), projekt Vercel, zmienne osobno dla Preview i Production.
- **Gotowe gdy:** CI zielone, Preview wskazuje wyłącznie bazę Development.
- **Zależności:** P0.1, D18, założone przez Ciebie konto Supabase z dostępem dla CLI. Utworzenie repozytorium i projektów wymaga zgody.

### P0.3 Supabase Auth
- **Zadania:** lokalny Supabase na własnych portach (zakres `553xx`), logowanie, wylogowanie, ochrona tras i akcji, wyłączona rejestracja, rola admina w `app_metadata`, `SECURITY.md`.
- **Gotowe gdy:** T01, T02, T03 lokalnie, użytkownik bez roli admina nie ma dostępu.
- **Zależności:** P0.1. Konto administratora w chmurze i hasło ustawiasz samodzielnie.

### P0.4 Migracje i RLS
- **Zadania:** enumy, 13 tabel (`quality_checks` i `order_releases` w P0.10, po D6 i D7), klucze, ograniczenia (`devices.order_id`, `order_number`, `idempotency_key`, `order_releases.order_id` unikalne, jedno aktywne przypisanie), indeksy, RLS, odebrane domyślne uprawnienia, tabele historyczne bez `UPDATE` i `DELETE`, mechanizm zapisu audytu, `DATABASE_SCHEMA.md`.
- **Gotowe gdy:** migracje przechodzą na czystej lokalnej bazie, pgTAP potwierdza T30 dla każdej tabeli i funkcji.
- **Zależności:** P0.3. D1 dla enuma `data_policy`. Tabele zależne od D6, D7, D13, D14 mogą dojść osobnymi migracjami w swoich etapach.

### P0.5 Klienci i pracownicy
- **Zadania:** dodawanie, edycja, wyszukiwanie, normalizacja telefonu, wiele osób pod jednym numerem, podpowiedź istniejącego klienta, pracownicy z seedem czterech osób i dezaktywacją.
- **Gotowe gdy:** T04, T05, T06.
- **Zależności:** P0.4, D3.

### P0.6 Urządzenia i usługi
- **Zadania:** cztery formularze i schematy Zod, checklista, akcesoria, katalog usług z aktywacją, wiele usług z opisami.
- **Gotowe gdy:** każdy typ przechodzi test zapisu i odczytu na poziomie schematów i bazy.
- **Zależności:** P0.4, D1, D14, D15.

### P0.7 Numeracja i zlecenia
- **Z P0.6:** funkcja tworzenia przyjmuje też checklistę, akcesoria i części; wymaga usługi `pc_build` i komputera stacjonarnego dla części.
- **Zadania:** `create_service_order`, licznik, historia początkowa, przypisanie, audyt.
- **Gotowe gdy:** T14, T15 (co najmniej 50 równoległych wywołań, zero duplikatów), T16, T26 w części numeracji, T27. Błąd w dowolnym kroku nie zostawia częściowych danych.
- **Zależności:** P0.5, P0.6, D4.

### P0.8 Formularz przyjęcia
- **Zadania:** klient, urządzenie, usługi, przyjmujący, technik, priorytet, termin, podsumowanie, ochrona przed podwójnym wysłaniem, ekran szczegółów (Podsumowanie, Urządzenie).
- **Gotowe gdy:** T07–T12 w Playwright.
- **Zależności:** P0.7, D5, D13.

### P0.9 Kolejki, statusy, wyszukiwarka, dashboard
- **Zadania:** lista i filtry, kolejki, `change_order_status`, zmiana technika, wyszukiwarka z Ctrl+K i Cmd+K, dashboard. Przejście do `completed` pozostaje zablokowane do P0.10.
- **Gotowe gdy:** T13, T17, T18, T26, T32. Niedozwolone przejścia odrzucane przy bezpośrednim wywołaniu. `diagnostics → quality_check` tylko przy raporcie `no_fault_found` (do P0.11 zablokowane). `ready_for_pickup` zablokowane do czasu zapisu kontroli jakości w P0.10.
- **Zależności:** P0.8, D2, D13.

### P0.10 Dokumenty i wydanie
- **Zadania:** kontrola jakości, zapis wydania, dwa szablony A4, snapshot, reprint, wersje, `completed` w jednej transakcji z wydaniem i dokumentem, zwrot po `cancelled` i `uneconomical` bez zmiany statusu, widok „Do zwrotu”.
- **Gotowe gdy:** T23, T24, T25, T31, drugi zapis wydania tego samego zlecenia odrzucony. Podgląd wydruku sprawdzony z bardzo długimi tekstami.
- **Zależności:** P0.9, D6, D7, D8, D9.

### P0.11 Diagnostyka
- **Zadania:** formularz, lista, wyniki, korekta nowym wpisem (poprawia się ostatni raport).
- **Gotowe gdy:** T19, T20.
- **Zależności:** P0.7, D21, D22.

### P0.12 Work Logs
- **Zadania:** formularz, typy, czas opcjonalny, korekta nowym wpisem, widok dziennika.
- **Gotowe gdy:** T21, T22.
- **Zależności:** P0.7.

### P0.13 Audyt i historia
- **Zadania:** przegląd pokrycia audytu, widok Historia, kontrole spójności, logowanie błędów bez danych osobowych i sekretów.
- **Gotowe gdy:** test dla każdej operacji zapisu potwierdza wpis audytu, próby nadpisania historii są odrzucane.
- **Zależności:** P0.10–P0.12.

### P0.14 Testy końcowe i odbiór
- **Zadania:** pełny przebieg T01–T32, przegląd bezpieczeństwa, wdrożenie, kopia i odtworzenie do czystej bazy, `TEST_REPORT.md`.
- **Gotowe gdy:** T28, T29 i wszystkie krytyczne testy mają wynik PASS, spełnione Definition of Done.
- **Zależności:** wszystko, projekty na nowym koncie Supabase. Operacje produkcyjne tylko po zgodzie.

## Przypadki szczególne do przetestowania

| Sytuacja | Oczekiwane zachowanie | Etap |
|---|---|---|
| Przyjęcie 1. dnia miesiąca o 00:30 w Warszawie (w UTC jeszcze poprzedni miesiąc) | numer z nowego miesiąca | P0.7 |
| Podwójne kliknięcie lub ponowienie po utracie sieci | jedno zlecenie, ten sam numer | P0.7, P0.8 |
| Dwie karty zmieniają status tego samego zlecenia | druga dostaje czytelny błąd, nic nie jest nadpisane | P0.9 |
| `+48 600-100-200` i `600100200`, wspólny numer w rodzinie | znalezione oba zapisy, bez wymuszonego łączenia klientów | P0.5 |
| Bardzo długi opis usterki na dokumencie | nic nie ucięte, kolejna strona A4 czytelna | P0.10 |

## Decyzje do zatwierdzenia

Zatwierdzone 2026-12-05: D1–D7, D11–D16, D19–D40. Reszta czeka. D10 zastąpione przez D33; części D23, D25 i D26 zastąpione przez D30, D31 i D35. D1–D10 odpowiadają pytaniom z promptu, D11–D18 wynikły z audytu.

| ID | Pytanie | Rekomendacja | Potrzebne przed |
|---|---|---|---|
| D1 | Wartości `data_policy` | **Zatwierdzone:** `preserve`, `erase_allowed`, `not_applicable`, wybór obowiązkowy | P0.4 |
| D2 | Znaczenie `waiting_customer` | **Zatwierdzone:** dowolna decyzja klienta (koszt, sposób naprawy, dane), obowiązkowa notatka | P0.9 |
| D3 | Nieaktywni pracownicy | **Zatwierdzone:** niewybieralni w nowych wpisach, widoczni w historii | P0.5 |
| D4 | Przypisania | **Zatwierdzone:** ten sam aktywny technik nic nie zmienia, powrót to nowy wpis, zdjęcie przypisania zamyka wpis | P0.7 |
| D5 | Technik przy przyjęciu | **Zatwierdzone:** opcjonalny | P0.8 |
| D6 | Kontrola jakości | **Zatwierdzone:** usterka sprawdzona, urządzenie przetestowane, akcesoria kompletne, polityka danych dotrzymana (wszystkie cztery), kto i kiedy, uwagi opcjonalne; niezaliczona cofa do `in_progress` | P0.10 |
| D7 | Dane wydania | **Zatwierdzone:** wydający, data, odbierający (domyślnie klient), zwrócone akcesoria, uwagi, podpis na papierze; wpisów nie można zmienić | P0.10 |
| D8 | Warunki przyjęcia i zgoda | treść od Ciebie (najlepiej po konsultacji prawnej), wersja i tekst w snapshocie, podpis na papierze i pole potwierdzenia | P0.10 |
| D9 | Archiwum PDF | nie, sam wydruk HTML ze snapshotu | P0.10 |
| D10 | Konta lub PIN pracowników | **Zastąpione przez D33** (wcześniej: nie w MVP, model ma to umożliwiać) | rozszerzenie |
| D11 | Zwrot po `cancelled` i `uneconomical` | **Zatwierdzone:** status zostaje, zwrot zapisuje się w `order_releases` z dokumentem wydania; `completed` tylko po udanej realizacji | P0.10 |
| D12 | Dodatkowe przejścia | **Zatwierdzone:** anulowanie z każdego statusu przed `ready_for_pickup`; `in_progress ↔ waiting_parts`; `in_progress ↔ waiting_customer`; `waiting_customer → uneconomical`; `diagnostics → quality_check` przy braku usterki | P0.9 |
| D13 | Priorytet, termin, przeterminowanie | **Zatwierdzone:** `normal`, `high`, `urgent`; termin opcjonalny; przeterminowane to data po terminie i status inny niż `ready_for_pickup`, `completed`, `cancelled`, `uneconomical` | P0.8 |
| D14 | Checklista i akcesoria | **Zatwierdzone:** listy na typ urządzenia plus pole „inne” (`src/modules/devices/options.ts`) | P0.6 |
| D15 | Pola komputera stacjonarnego | **Zatwierdzone:** opcjonalne producent, model, numer seryjny | P0.6 |
| D16 | Plany i konta | **Zatwierdzone:** osobne konto Supabase (zakładasz je samodzielnie), Vercel Hobby, bo użytek jest prywatny. Przy planie Free: własne kopie bazy i ryzyko wstrzymania projektu po okresie małej aktywności | P0.2 |
| D17 | RODO | **Mechanizm zrobiony 2026-12-06** (`anonymize_customer`, przycisk na karcie klienta, admin, powód, bez otwartych zleceń, nieodwracalne). Okres przechowywania do ustalenia przez właściciela przed danymi prawdziwych klientów | przed produkcją |
| D18 | Repozytorium | prywatne `servicedesk` na koncie `JuriByQ` | P0.2 |
| D19 | Składanie komputera | **Zatwierdzone:** usługa z listą części z cenami i sumą; zapis części razem ze zleceniem | P0.6, P0.7 |
| D20 | Wymagane dane klienta | **Zatwierdzone:** wystarczy jedno z: imię, nazwisko, telefon, e-mail | P0.10 |
| D21 | Obowiązkowe pola raportu | **Zatwierdzone:** tylko technik i wynik | P0.11 |
| D22 | Kiedy można dodać raport | **Zatwierdzone:** w każdym otwartym statusie, nie po `completed`, `cancelled`, `uneconomical` | P0.11 |
| D23 | Wpis dziennika pracy | **Zatwierdzone:** pracownik, rodzaj i notatka, czas opcjonalny, tylko w otwartym zleceniu, korekta dowolnego aktualnego wpisu. Ręczny czas: patrz D31 | P0.12 |
| D24 | Treść wydruku wydania | **Zatwierdzone:** dla każdego wpisu krok, notatka i czas; z ostatniego raportu ustalenia i rekomendacje; domyślnie nic | P0.12 |
| D25 | Stoper | **Zatwierdzone:** play i pauza mierzą czas kroku, zakończenie z notatką tworzy wpis; zlecenia z otwartym pomiarem nie można zamknąć. „Kilka stoperów naraz” zastąpione przez D30 | P0.12 |
| D26 | Widok historii | **Zatwierdzone:** oś czasu zlecenia i lista zmienionych pól klienta; bez starych wartości i bez ekranu surowego audytu. Zakaz starych wartości dla danych nieosobowych zastąpiony przez D35 | P0.13 |
| D27 | Technik w zamkniętym zleceniu | **Zatwierdzone:** bez zmian | P0.13 |
| D28 | SLA | **Zatwierdzone:** 24/7; pauza tylko w `waiting_customer` i `waiting_parts`; start `received_at`; koniec przy `ready_for_pickup`, `cancelled`, `uneconomical`; limity priorytetów nieustalone | E5 |
| D29 | Historia pauz SLA | **Zatwierdzone:** tabela `order_sla_pauses`, bez drugiej historii statusów | E5 |
| D30 | Timer | **Zatwierdzone:** jeden aktywny na technika; wstrzymany nie jest aktywny; start przy trwającym gdzie indziej odrzucony ze wskazaniem zlecenia | E6 |
| D31 | Czas pracy | **Zatwierdzone:** jeden rejestr; wpis bez timera to ręczny czas z uzasadnieniem; dawne minuty zostają jako ręczne | E6 |
| D32 | Szablony | **Zatwierdzone:** pracownicy i admin tworzą, edytują i wyłączają; kategorie tylko admin | E3 |
| D33 | Konta | **Zatwierdzone:** kilka kont, role `admin` i `employee`; podział uprawnień w rozdziale 3 specyfikacji rozszerzenia | E1b |
| D34 | Wykonawca wpisu | **Zatwierdzone:** pracownik tylko jako on sam; admin może wskazać inną osobę | E1b |
| D35 | Wartości w audycie | **Zatwierdzone:** stare i nowe dla danych nieosobowych; historia danych klienta osobno, z możliwością anonimizacji | E1a |
| D36 | Komunikaty dla klienta | **Zatwierdzone:** bez portalu: zapisywane w systemie i do wyboru na wydruk; teksty statusów w specyfikacji rozszerzenia | E2 |
| D37 | Powód zwrotu | **Zatwierdzone:** osobny tekst dla klienta zamiast wewnętrznej notatki statusu | E2 |
| D38 | Usuwanie zlecenia | **Zatwierdzone:** logiczne, tylko admin, w każdym statusie, z powodem; trwający timer najpierw zakończyć; przywraca admin | E4 |
| D39 | Kolejność rozszerzenia | **Zatwierdzone:** E1a, E1b, E2–E9; CI i kopia z odtworzeniem przed pierwszą nową migracją rozszerzenia w chmurze | E1a |
| D40 | Zakres odbioru | **Zatwierdzone:** odbiór na bazie Development (CI, kopia z odtworzeniem, wdrożenie, przegląd), potem produkcja: osobny projekt Supabase, `main`, działający adres; każdy krok produkcji za osobną zgodą; D8 i D17 przed prawdziwymi klientami | P0.14 |

## Ryzyka

| Ryzyko | Reakcja |
|---|---|
| Niezgodne najnowsze wersje bibliotek | przypięte wersje, build jako bramka P0.1 |
| Kolizja z lokalnym Supabase YoFit | osobne porty i `project_id`, żadnych poleceń na cudzym stosie |
| Brak jeszcze nowego konta Supabase | etapy lokalne trwają, P0.2 w chmurze, T28 i T29 pozostają BLOCKED |
| Supabase Free wstrzymuje mało aktywny projekt i nie daje kopii jak Pro | regularny `supabase db dump` poza usługą, instrukcja wznowienia |
| Użytek przestaje być prywatny | przed pierwszą odpłatną usługą przegląd planu Vercel |
| Rozrost zakresu | backlog 2.1+ tylko po osobnej decyzji |
| Utrata danych po starcie | kopie poza usługą i sprawdzone odtworzenie przed pierwszym prawdziwym klientem |

## Kolejność startu

1. P0.1, możliwy od razu po zgodzie.
2. P0.3 i P0.4 lokalnie. D1 potrzebne przed P0.4.
3. P0.2, gdy powstanie konto Supabase i zapadnie D18.
4. Dalej P0.5–P0.14 zgodnie z zależnościami.

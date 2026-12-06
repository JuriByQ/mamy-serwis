# ServiceDesk 2.0: dziennik prac

## 2026-12-05: audyt i plan (przed P0.1)

- **Zakres:** audyt folderu, dysku, GitHub, Vercel, Supabase i narzędzi; zapis roadmapy z czatu; raport i plan.
- **Zmienione pliki:** `SERVICEDESK_ROADMAP.md`, `AUDIT_REPORT.md`, `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_LOG.md` (wszystkie nowe).
- **Testy aplikacji:** TypeScript, lint, build, unit, integration, E2E, security: NOT RUN (brak aplikacji).
- **Problemy:** brak istniejącego repozytorium; luki G1–G13; TypeScript 7 poza zakresem narzędzi lint; porty Supabase zajęte przez YoFit; limit darmowych projektów Supabase.
- **Pozostałe zadania:** zgoda na P0.1; decyzje D1–D18.

## 2026-12-05: poprawki specyfikacji po decyzjach (przed P0.1)

- **Zakres:** zatwierdzone D11, D12, D16, tabele `quality_checks` i `order_releases`, TypeScript 6.0.3, osobne porty; użytek prywatny.
- **Zmienione pliki:** `SERVICEDESK_ROADMAP.md` (1.1), `docs/SERVICEDESK_ROADMAP_v1.0.md` (kopia oryginału), `IMPLEMENTATION_PLAN.md`, `AUDIT_REPORT.md`, `IMPLEMENTATION_LOG.md`.
- **Testy aplikacji:** NOT RUN (brak aplikacji). Dodane do zakresu T31, T32.
- **Pozostałe zadania:** zgoda na P0.1; pola D6 i D7; D1–D5, D8–D10, D13–D15, D17, D18; konto Supabase.

## 2026-12-05: drugie połączenie Supabase (przed P0.1)

- **Zakres:** dodane połączenie MCP `supabase-servicedesk` (zakres lokalny, tylko ten folder, funkcje `account,database,debugging,development,docs`); właściciel autoryzował logowanie w przeglądarce. Zapisany prompt roboczy.
- **Zmienione pliki:** `~/.claude.json` (przez `claude mcp add`), `docs/SERVICEDESK_PROMPT.md` (nowy), `IMPLEMENTATION_LOG.md`.
- **Weryfikacja:** `claude mcp get` pokazuje „Connected”. Którą organizację widzi połączenie: NEEDS VERIFICATION (narzędzia niedostępne w sesji, w której je dodano).
- **Pozostałe zadania:** sprawdzić organizację w nowej sesji; po zgodzie utworzyć `servicedesk-dev`; zawęzić adres do `project_ref`.

## 2026-12-05: weryfikacja połączenia `supabase-servicedesk` (przed P0.1)

- **Zakres:** tylko odczyt przez MCP `supabase-servicedesk` (lista organizacji, plan, lista projektów, tabele i migracje istniejącego projektu, dokumentacja limitów). W Supabase nic nie utworzono, nie zmieniono ani nie usunięto.
- **Organizacja:** `JuriByQ` (`ypimlogmslfckmjnhacw`), plan `free`. Jedyna widoczna.
- **Projekty:** jeden, `JuriByQ's Project` (`ggtgmkumhxteorjnngia`), `eu-west-1`, `ACTIVE_HEALTHY`, PostgreSQL 17, utworzony 2026-12-05T13:40Z. Brak tabel w schemacie `public`, brak migracji. Pozostałych schematów, Auth i Storage nie sprawdzano.
- **YoFit:** na liście brak organizacji i projektu o tej nazwie, więc nie stwierdzono błędu autoryzacji.
- **Limit planu Free** (dokumentacja Supabase, „Billing FAQ”): dwa aktywne darmowe projekty, liczone dla właścicieli i administratorów; wstrzymane się nie liczą.
- **Zmienione pliki:** `IMPLEMENTATION_LOG.md`.
- **Testy aplikacji:** NOT RUN (brak aplikacji).
- **Propozycja (czeka na zgodę):** zamiast tworzyć nowy projekt, użyć istniejącego jako `servicedesk-dev` (zmiana nazwy w panelu), a drugie miejsce zostawić na produkcję.
- **Pozostałe zadania:** decyzja o `servicedesk-dev`; potem zawęzić adres MCP do `project_ref`; zgoda na P0.1; pozostałe decyzje z planu.

## 2026-12-05: P0.1 Bootstrap

- **Decyzje właściciela:** kontynuować; projekt ma się nazywać `mamy-serwis` (istniejący projekt Supabase jako Development).
- **Zakres:** `git init` (gałąź `main`, bez commitu), Next.js 16.5.0, TypeScript 6.0.3, Tailwind 4, shadcn/ui, ESLint 9, Prettier, Vitest, Playwright, 10 tras z polską nawigacją, strona 404.
- **Zmienione pliki:** `package.json`, `package-lock.json`, konfiguracje w katalogu głównym, `src/`, `tests/`, `e2e/`, `.claude/launch.json`, `README.md`, `ARCHITECTURE.md`, `TEST_REPORT.md`, plan `docs/superpowers/plans/2026-12-05-p0-1-bootstrap.md`, roadmapa i plan.
- **Testy:** typecheck, lint, format, build PASS; unit 9/9; E2E 13/13; widok sprawdzony na szerokości komputera i 375 px.
- **Problemy:** zmiana nazwy projektu Supabase czeka na logowanie właściciela w panelu; menu na telefonie zajmuje około 45% ekranu (do poprawy przy P0.8); nieużywane jeszcze `src/modules/`.
- **Pozostałe zadania:** commit i gałąź `develop`; P0.3 (potrzebne lokalne Supabase na portach `553xx`), przed P0.4 decyzja D1.

## 2026-12-05: pierwszy push

- **Zakres:** commit `8b51d9d`, gałęzie `main` i `develop` wypchnięte do `JuriByQ/mamy-serwis`. Repozytorium publiczne za wyraźną zgodą właściciela. Autor commita z adresem `noreply`. `AGENTS.md` (generuje `next dev`) dodany do `.gitignore`.
- **Testy:** świeży klon: `npm ci`, typecheck, lint, format, unit, build PASS.
- **Supabase:** właściciel zgłosił zmianę nazwy projektu na `mamy-serwis` (nie weryfikowane z tej sesji).

## 2026-12-05: P0.3 Supabase Auth, część lokalna

- **Zakres:** lokalny Supabase `mamy-serwis` (porty `553xx`, obok działającego YoFit, którego nie ruszano), logowanie, wylogowanie, ochrona tras, wyłączona rejestracja, rola z `app_metadata`.
- **Zmienione pliki:** `src/proxy.ts`, `src/lib/auth/`, `src/lib/supabase/`, `src/modules/auth/`, `src/app/` (grupa `(app)`, `logowanie`), `supabase/`, `scripts/local-test-users.mjs`, testy, konfiguracje, dokumentacja, nowy `SECURITY.md`.
- **Testy:** typecheck, lint, format, build PASS; unit 15/15; integration 2/2; E2E 30/30.
- **Problemy:** trzy testy E2E najpierw nie przeszły, bo selektor łapał też element `alert` Next.js; poprawiony selektor.
- **Stan git:** gałąź `feature/p0-3-auth`, commit i push za zgodą właściciela.
- **Pozostałe zadania:** konfiguracja Auth w chmurze; D1 przed P0.4; CI i Vercel (P0.2).

## 2026-12-05: P0.4 Migracje i RLS, część lokalna

- **Decyzje właściciela:** D1 zatwierdzone (`preserve`, `erase_allowed`, `not_applicable`).
- **Zakres:** 6 typów ENUM, 13 tabel, ograniczenia i indeksy, RLS, odebrane domyślne uprawnienia, niezmienność historii, audyt. Poza zakresem: `quality_checks`, `order_releases`, priorytet i termin, checklista, seedy.
- **Zmienione pliki:** `supabase/migrations/20261205151111_initial_schema.sql`, `supabase/tests/`, `tests/integration/data-api.test.ts`, `package.json` (`test:db`), `DATABASE_SCHEMA.md` (nowy), plan P0.4, dokumentacja.
- **Testy:** typecheck, lint, format, build PASS; unit 15/15; pgTAP 43/43 (także na czystej bazie od zera); integration 18/18; E2E 30/30.
- **Problemy:** `supabase migration new` czekało na dane z wejścia (używać `< /dev/null`); `supabase test db` nie widział testów w katalogu tymczasowym, użyto `psql` w kontenerze.
- **Pozostałe zadania:** migracja w chmurze (za zgodą); push gałęzi; P0.2; D3 przed P0.5.
- **Stan git:** commit na `feature/p0-4-schema`.

## 2026-12-05: P0.5 Klienci i pracownicy, część lokalna

- **Decyzje właściciela:** D3 zatwierdzone. Gałąź P0.4 wypchnięta.
- **Zakres:** dodawanie, edycja i wyszukiwanie klientów, normalizacja telefonu, ostrzeżenie przy istniejącym numerze z możliwością dodania innej osoby, pracownicy w Ustawieniach (dodawanie, zmiana nazwy, dezaktywacja), czterech pracowników startowych, blokada nieaktywnych w bazie. Bez usuwania klientów (D17).
- **Zmienione pliki:** `supabase/migrations/20261205152401_employees_rules.sql`, `supabase/tests/employees.test.sql`, `src/modules/customers/`, `src/modules/employees/`, `src/app/(app)/` (`klienci`, `ustawienia`, `error.tsx`), `src/lib/field.ts`, `src/modules/auth/login-form.tsx`, `tests/unit/customers.test.ts`, `e2e/customers.spec.ts`, `e2e/employees.spec.ts`, `playwright.config.ts`, plan P0.5, dokumentacja.
- **Testy:** typecheck, lint, format, build PASS; unit 40/40; pgTAP 53/53 (także na czystej bazie); integration 18/18; E2E 36/36.
- **Problemy:** testy E2E zostawiają w lokalnej bazie przykładowych klientów i nieaktywnych pracowników.
- **Pozostałe zadania:** chmura (P0.2); D14 i D15 przed P0.6.
- **Stan git:** commit i push gałęzi `feature/p0-5-customers` za zgodą właściciela.

## 2026-12-05: P0.6 Urządzenia i usługi, część lokalna

- **Decyzje właściciela:** D14 i D15 zatwierdzone; nowe D19: usługa „Składanie komputera” z listą części, z cenami.
- **Zakres:** schematy czterech typów urządzeń, checklista i akcesoria, katalog czterech usług z aktywacją, wiele usług z opisami, lista części z sumą, formularz na `/zlecenia/nowe` sprawdzający dane bez zapisu. Przyjęte założenie: zlecenie wymaga co najmniej jednej usługi.
- **Zmienione pliki:** `supabase/migrations/20261205153415_devices_services.sql`, `supabase/tests/devices.test.sql`, `src/modules/devices/`, `src/modules/intake/`, `src/modules/services/`, `src/lib/optional-text.ts`, `src/modules/customers/schema.ts`, strony `zlecenia/nowe` i `ustawienia`, testy, konfiguracje testów, plan P0.6, dokumentacja.
- **Testy:** typecheck, lint, format, build PASS; unit 66/66; pgTAP 64/64 (także na czystej bazie); integration 23/23; E2E 40/40.
- **Problemy:** pierwszy przebieg E2E 39/40 (błąd w teście) i ostrzeżenie lint o nieużywanym parametrze; oba poprawione.
- **Pozostałe zadania:** chmura (P0.2); zapis zlecenia z częściami (P0.7).
- **Stan git:** commit i push gałęzi `feature/p0-6-devices-services` za zgodą właściciela.

## 2026-12-05: P0.7 Numeracja i zlecenia, część lokalna

- **Decyzje właściciela:** D4 zatwierdzone. Gałąź P0.6 wypchnięta.
- **Zakres:** `create_service_order`, `assign_technician`, numeracja miesięczna, idempotency key, `received_at` i `received_by` niezmienne. Bez zmian na ekranach.
- **Zmienione pliki:** `supabase/migrations/20261205154015_orders.sql`, `supabase/tests/orders.test.sql`, `tests/integration/orders.test.ts`, `tests/integration/helpers.ts`, `tests/integration/data-api.test.ts`, plan P0.7, dokumentacja.
- **Testy:** typecheck, lint, format, build PASS; unit 66/66; pgTAP 88/88 (także na czystej bazie); integration 33/33; E2E 40/40.
- **Problemy:** plan pgTAP miał 25 zamiast 24 asercji, poprawiony. Testy równoległości zostawiają w lokalnej bazie około 57 przykładowych zleceń na przebieg.
- **Pozostałe zadania:** chmura (P0.2); D5 i D13 przed P0.8.
- **Stan git:** commit i push gałęzi `feature/p0-7-orders` za zgodą właściciela.

## 2026-12-05: P0.8 Formularz przyjęcia, część lokalna

- **Decyzje właściciela:** D5 i D13 zatwierdzone. Gałąź P0.7 wypchnięta.
- **Zakres:** wybór lub dodanie klienta (z podpowiedzią przy znanym numerze), dane przyjęcia, priorytet i termin, podsumowanie, zapis z kluczem idempotentnym, ekran zlecenia (Podsumowanie, Urządzenie), odnośnik z karty klienta, zwijane menu na telefonie.
- **Zmienione pliki:** `supabase/migrations/20261205155943_order_priority.sql`, `supabase/tests/priority.test.sql`, `src/modules/intake/`, `src/modules/orders/`, `src/modules/devices/describe.ts`, `src/modules/customers/queries.ts`, `src/components/`, strony `zlecenia/nowe`, `zlecenia/[id]`, `klienci/[id]`, testy, konfiguracja Playwright, plan P0.8, dokumentacja.
- **Testy:** typecheck, lint, format, build PASS; unit 79/79; pgTAP 92/92 (także na czystej bazie); integration 33/33; E2E 48/48.
- **Problemy:** dwa błędy typów poprawione przed testami; port czystej bazy zajęty, użyto innych; testy zostawiają w lokalnej bazie przykładowe dane.
- **Pozostałe zadania:** chmura (P0.2); D2 przed P0.9.
- **Stan git:** commit i push gałęzi `feature/p0-8-intake` za zgodą właściciela.


## 2026-12-05: P0.9 Kolejki, statusy, wyszukiwarka, panel, część lokalna

- **Decyzje właściciela:** D2 zatwierdzone: `waiting_customer` to dowolna oczekiwana decyzja klienta, z krótką notatką. Gałąź P0.8 wypchnięta.
- **Zakres:** `change_order_status`, widok `order_list`, `search_orders`; lista z filtrami, nieprzypisane, kolejki techników, zmiana statusu i technika, historia, wyszukiwarka z Ctrl/Cmd+K, panel główny. Przyjęte założenia: „Realizowane” to `in_progress`; „Do zwrotu” to `cancelled` i `uneconomical` (do czasu zapisu wydania w P0.10).
- **Zmienione pliki:** `supabase/migrations/20261205160636_workflow.sql`, `supabase/tests/workflow.test.sql`, `tests/unit/workflow.test.ts`, `tests/integration/workflow.test.ts`, `e2e/workflow.spec.ts`, `playwright.config.ts`, `src/modules/orders/`, `src/components/global-search.tsx`, `src/components/app-shell.tsx`, strony `/`, `zlecenia`, `zlecenia/nieprzypisane`, `zlecenia/[id]`, `kolejki`, plan P0.9, dokumentacja.
- **Testy:** typecheck, lint, format, build PASS; unit 85/85; pgTAP 110/110 (także na czystej bazie); integration 39/39; E2E 53/53.
- **Problemy:** dwa błędy w sortowaniu testu pgTAP; funkcja `async` zwracająca zapytanie wykonywała je za wcześnie (wykryte przez typy); kolejki miały wspólny limit, przez który duża liczba nieprzypisanych mogła ukryć przypisane (teraz osobne zapytanie na technika). Wszystko poprawione.
- **Pozostałe zadania:** chmura (P0.2); D6–D9 przed P0.10; decyzja, czy wolno zmieniać technika w zamkniętym zleceniu.
- **Stan git:** commit i push gałęzi `feature/p0-9-queues` za zgodą właściciela.

## 2026-12-05: P0.2 (fragment) Budowanie na Vercelu

- **Decyzje właściciela:** zgoda na `vercel.json`, commit i push.
- **Zakres:** budowanie kończyło się błędem `STATIC_BUILD_NO_OUT_DIR`, bo projekty nie miały ustawionego typu Next.js.
- **Zmienione pliki:** `vercel.json`, `ARCHITECTURE.md`, ten dziennik.
- **Testy:** format PASS; wdrożenia podglądowe commita `70ffb17` w obu projektach: success. Działanie wdrożonej aplikacji: NOT RUN.
- **Problemy:** dwa projekty Vercel na jedno repozytorium; brak zmiennych środowiskowych; baza w chmurze bez migracji.
- **Pozostałe zadania:** reszta P0.2 (baza w chmurze, rejestracja wyłączona, konto administratora, zmienne na Vercelu, CI); właściciel usuwa zbędny projekt `mamyserwis`.
- **Stan git:** commit i push na `feature/p0-9-queues`.

## 2026-12-05: P0.2 (fragment) Baza Development w chmurze

- **Decyzje właściciela:** zgoda na uruchomienie bazy w chmurze i wyłączenie publicznej rejestracji; właściciel zalogował się w przeglądarce wbudowanej i uruchomił SQL.
- **Zakres:** 6 migracji w projekcie `ggtgmkumhxteorjnngia` jako jedna transakcja z blokadą na niepusty schemat, wpisy wersji w `supabase_migrations.schema_migrations`; Auth: wyłączona rejestracja, minimalne hasło 12 (anonimowe logowania były już wyłączone).
- **Przebieg:** wtyczka Supabase i CLI widzą tylko konto YoFit (nie używane do chmury); wklejanie w panelu przeglądarki nie zadziałało. Migracje weszły przy uruchomieniu przez właściciela; kolejne uruchomienie zatrzymała blokada „Schemat public nie jest pusty”.
- **Zmienione pliki:** `scripts/cloud-db-push.sh`, `scripts/cloud-db-check.sql` (przygotowane na przyszłe migracje, przeciw chmurze NOT RUN), `.gitignore`, `SECURITY.md`, `ARCHITECTURE.md`, `TEST_REPORT.md`, `SERVICEDESK_ROADMAP.md`, `IMPLEMENTATION_PLAN.md`, ten dziennik.
- **Testy:** w tabeli w `TEST_REPORT.md`.
- **Pozostałe zadania:** konto administratora, zmienne środowiskowe na Vercelu, adres aplikacji w Auth, sprawdzenie logowania, CI; usunięcie zbędnego projektu Vercel `mamyserwis`.
- **Stan git:** commit i push na `feature/p0-9-queues` za zgodą właściciela.

## 2026-12-05: P0.2 (fragment) Konto administratora w chmurze

- **Decyzje właściciela:** właściciel założył konto i zgodził się na nadanie mu roli administratora.
- **Zakres:** `app_metadata.role = "admin"` dla jedynego konta w projekcie `mamy-serwis` (polecenie działa tylko przy dokładnie jednym koncie).
- **Zmienione pliki:** `SECURITY.md`, `ARCHITECTURE.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** wynik SQL: 1 konto, rola `admin`, e-mail potwierdzony. Logowanie z aplikacji: NOT RUN.
- **Pozostałe zadania:** zmienne `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` na Vercelu, ponowne wdrożenie, sprawdzenie logowania.
- **Stan git:** bez commita.

## 2026-12-05: P0.2 (fragment) Pierwsze logowanie w podglądzie

- **Decyzje właściciela:** właściciel dodał na Vercelu (`mamy-serwis`) zmienne `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Zakres:** sprawdzone nazwy zmiennych (bez wartości), ponowne wdrożenie podglądu `feature/p0-9-queues`.
- **Zmienione pliki:** `TEST_REPORT.md`, `ARCHITECTURE.md`, `SERVICEDESK_ROADMAP.md`, `IMPLEMENTATION_PLAN.md`, ten dziennik.
- **Testy:** wdrożenie gotowe; logowanie administratora: PASS (zgłoszone przez właściciela).
- **Pozostałe zadania:** CI, produkcja (`main`), usunięcie zbędnego projektu `mamyserwis`, D6–D9 przed P0.10.
- **Stan git:** bez commita (czeka na zgodę).

## 2026-12-05: potwierdzenie projektu Development (sesja weryfikacji MCP)

- **Decyzje właściciela:** istniejący projekt `ggtgmkumhxteorjnngia` służy jako Development (zamiast nowego `servicedesk-dev`).
- **Weryfikacja:** odczyt przez MCP `supabase-servicedesk`: projekt nazywa się już `mamy-serwis`, `eu-west-1`, `ACTIVE_HEALTHY`. W Supabase nic nie zmieniono.
- **Zmienione pliki:** ten dziennik.
- **Stan git:** bez commita.

## 2026-12-05: P0.10 Kontrola jakości, wydanie i dokumenty A4

- **Decyzje właściciela:** zatwierdzone D6 i D7; nowe D20 (klient: wystarczy imię, nazwisko, telefon albo e-mail); po utworzeniu zlecenia ma powstać wydruk dla klienta.
- **Zakres:** migracja `20261205191045_documents.sql` (D20, `quality_checks`, `order_releases`, `record_quality_check`, `release_order`, `issue_document`, dokument przyjęcia w transakcji zlecenia); formularze kontroli i wydania, zakładka „Dokumenty”, `/dokumenty`, kartka A4; wyszukiwanie klienta także po imieniu i e-mailu.
- **Zmienione pliki:** migracja, `src/modules/documents/` (nowy), moduły `customers`, `intake`, `orders`, strony zleceń, klientów i dokumentów, `globals.css`, testy, dokumentacja, plan `docs/superpowers/plans/2026-12-05-p0-10-documents.md`.
- **Testy:** patrz `TEST_REPORT.md`: wszystko PASS lokalnie; chmura i CI: NOT RUN.
- **Problemy:** D8 bez treści warunków, więc dokument przyjęcia ich nie zawiera. D9 niezatwierdzone, przyjęto sam wydruk HTML. Zlecenia sprzed tej zmiany nie mają dokumentu; wystawia się go przyciskiem na ekranie zlecenia.
- **Pozostałe zadania:** migracja w chmurze (po zgodzie), D8, D9, P0.11.
- **Stan git:** commit i push gałęzi `feature/p0-10-documents` za zgodą właściciela.

## 2026-12-05: P0.10 migracja w chmurze Development

- **Decyzje właściciela:** zgoda na zastosowanie migracji P0.10 w projekcie `mamy-serwis`.
- **Zakres:** próba na jednorazowej bazie, potem jedna transakcja ze strażnikiem stanu w SQL Editorze (wbudowana przeglądarka, sesja właściciela); w oknie ostrzeżenia wybrane „Run and enable RLS” (RLS i tak włącza sama migracja).
- **Zmienione pliki:** `TEST_REPORT.md`, `SECURITY.md`, `ARCHITECTURE.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** patrz `TEST_REPORT.md`; ekrany po zalogowaniu w podglądzie: NOT RUN.
- **Problemy:** brak.
- **Pozostałe zadania:** sprawdzenie ekranów w podglądzie po zalogowaniu, D8, D9, P0.11, CI, produkcja.
- **Stan git:** bez commita (czeka na zgodę).
- **Uzupełnienie:** właściciel zalogował się w podglądzie i zgłosił, że działa.

## 2026-12-05: P0.11 Diagnostyka

- **Decyzje właściciela:** D21 (w raporcie obowiązkowe tylko technik i wynik), D22 (raport w każdym otwartym statusie).
- **Zakres:** migracja `20261205193301_diagnostics.sql` (`record_diagnostic`); zakładka „Diagnostyka”, ekran `/diagnostyka`, korekta ostatniego raportu, przejście `diagnostics → quality_check` po wyniku `no_fault_found`.
- **Zmienione pliki:** migracja, `src/modules/diagnostics/` (nowy), moduł `orders`, strony zlecenia i diagnostyki, testy, dokumentacja, plan `docs/superpowers/plans/2026-12-05-p0-11-diagnostics.md`.
- **Testy:** patrz `TEST_REPORT.md`: PASS lokalnie; chmura i CI: NOT RUN.
- **Problemy:** brak.
- **Pozostałe zadania:** migracja P0.11 w chmurze (po zgodzie), P0.12, D8, D9, D17, CI, produkcja.
- **Stan git:** commit i push gałęzi `feature/p0-11-diagnostics` za zgodą właściciela.

## 2026-12-05: P0.11 migracja w chmurze Development

- **Decyzje właściciela:** zgoda na zastosowanie migracji P0.11 w projekcie `mamy-serwis`.
- **Zakres:** próba na jednorazowej bazie, potem jedna transakcja ze strażnikiem stanu w SQL Editorze (wbudowana przeglądarka, sesja właściciela).
- **Zmienione pliki:** `TEST_REPORT.md`, `SECURITY.md`, `ARCHITECTURE.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** patrz `TEST_REPORT.md`; zapis raportu w podglądzie po zalogowaniu: NOT RUN.
- **Problemy:** brak.
- **Pozostałe zadania:** sprawdzenie raportu w podglądzie, P0.12, D8, D9, D17, CI, produkcja.
- **Stan git:** bez commita (czeka na zgodę).

## 2026-12-05: P0.11 poprawka ekranu Diagnostyka

- **Zgłoszenie właściciela:** zlecenia przestawionego na „W diagnostyce” nie widać w zakładce „Diagnostyka”.
- **Przyczyna:** ekran `/diagnostyka` pokazywał wyłącznie zapisane raporty; zlecenia były dostępne tylko przez mały odnośnik do przefiltrowanej listy.
- **Zakres:** na `/diagnostyka` listy „W diagnostyce” i „Oczekujące na diagnostykę” (kolejność pracy), odnośnik otwiera zakładkę „Diagnostyka” zlecenia; raporty pod nagłówkiem „Ostatnie raporty”. Bez zmian w bazie.
- **Zmienione pliki:** `src/app/(app)/diagnostyka/page.tsx`, `src/modules/orders/order-list.tsx`, `e2e/diagnostics.spec.ts`, ten dziennik.
- **Testy:** nowy test E2E najpierw FAIL, po poprawce PASS; typecheck, lint, format, build PASS; unit 101/101, pgTAP 158/158, integracyjne 44/44, E2E 61/61; ekran przy 1100 i 390 px bez przepełnienia i błędów w konsoli. Podgląd w chmurze: NOT RUN.
- **Problemy:** brak.
- **Pozostałe zadania:** doprecyzować oczekiwany „krok z ustaleniami z diagnozy”.
- **Stan git:** commit i push gałęzi `feature/p0-11-diagnostics` za zgodą właściciela.
- **Uzupełnienie:** właściciel potwierdził, że formularz raportu po kliknięciu zlecenia na ekranie „Diagnostyka” wystarcza jako „krok z ustaleniami z diagnozy”; nic więcej nie trzeba budować.

## 2026-12-05: P0.12 Dziennik pracy

- **Decyzje właściciela:** D23 (wpisy w każdym otwartym zleceniu), D24 (przy zamykaniu wybór dla każdego kroku: krok, notatka, czas; z diagnozy ustalenia i rekomendacje). Za „krok z serwisu” przyjęto wpis dziennika; właściciel zatwierdził ten opis.
- **Zakres:** migracja `20261205200024_work_logs.sql` (`record_work_log`, wybór treści w `issue_document` i `release_order`); zakładka „Dziennik pracy”, ekran `/dziennik`, wybór treści przy wydaniu, zwrocie i nowej wersji wydania; na wydruku „Zlecone usługi”, „Wykonane prace”, „Diagnoza”.
- **Zmienione pliki:** migracja, `src/modules/work-logs/` (nowy), `src/modules/documents/`, `src/modules/orders/queries.ts`, strony zlecenia i dziennika, testy, `playwright.config.ts`, dokumentacja, plan `docs/superpowers/plans/2026-12-05-p0-12-work-logs.md`.
- **Testy:** patrz `TEST_REPORT.md`: PASS lokalnie; chmura i CI: NOT RUN.
- **Problemy:** w teście E2E nazwa pola „Czynność” była dwuznaczna; poprawiona opcja w formularzu.
- **Ograniczenie:** notatkę można poprawić tylko przed zamknięciem zlecenia (także przed anulowaniem); później da się jedynie zmienić, czy jest drukowana.
- **Pozostałe zadania:** migracja P0.12 w chmurze (po zgodzie), D8, D9, D17, P0.13, P0.14, CI, produkcja.
- **Stan git:** commit i push gałęzi `feature/p0-12-work-logs` za zgodą właściciela.

## 2026-12-05: P0.12 migracja w chmurze Development

- **Decyzje właściciela:** zgoda na zastosowanie migracji P0.12 w projekcie `mamy-serwis`.
- **Zakres:** próba na jednorazowej bazie, potem jedna transakcja ze strażnikiem stanu w SQL Editorze (wbudowana przeglądarka, sesja właściciela); w oknie ostrzeżenia o operacji niszczącej wybrane „Run query” (jedyne usunięcie to stara sygnatura `issue_document`, zastępowana w tej samej transakcji).
- **Zmienione pliki:** `TEST_REPORT.md`, `SECURITY.md`, `ARCHITECTURE.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** patrz `TEST_REPORT.md`; ekrany po zalogowaniu w podglądzie: NOT RUN.
- **Problemy:** brak.
- **Pozostałe zadania:** sprawdzenie dziennika i wydruku w podglądzie, D8, D9, D17, P0.13, P0.14, CI, produkcja.
- **Stan git:** bez commita (czeka na zgodę).

## 2026-12-05: P0.12 stoper kroków serwisu

- **Decyzje właściciela:** czas ma być mierzony, nie szacowany; D25: wariant A (play i pauza na „Podsumowaniu”, „Zakończ krok” tworzy wpis dziennika; liczy serwer, kilka stoperów naraz, czas można poprawić, ręczne wpisy zostają, nie można zamknąć zlecenia z otwartym pomiarem).
- **Zakres:** migracja `20261205201847_work_timers.sql` (tabela `work_timers`, cztery funkcje, blokada zamknięcia), sekcja „Stoper”, testy. Dodane ponad uzgodnienie: „Odrzuć pomiar” dla przypadkowego włączenia.
- **Zmienione pliki:** migracja, `src/modules/work-logs/` (`timer.ts`, `timer-actions.ts`, `stopwatch.tsx`, `log-form.tsx`), `src/modules/orders/`, `src/modules/documents/actions.ts`, strona zlecenia, testy, `playwright.config.ts`, dokumentacja, plan `docs/superpowers/plans/2026-12-05-p0-12-stopwatch.md`.
- **Testy:** patrz `TEST_REPORT.md`: PASS lokalnie; chmura i CI: NOT RUN.
- **Problemy:** test w przeglądarce wykrył, że po odświeżeniu strony wznowienie wymagało ponownego wyboru technika; poprawione.
- **Pozostałe zadania:** migracja stopera w chmurze (po zgodzie; bez niej ekran zlecenia z tej gałęzi nie zadziała), sprawdzenie w podglądzie, D8, D9, D17, P0.13, P0.14, CI, produkcja.
- **Stan git:** commit i push gałęzi `feature/p0-12-stopwatch` za zgodą właściciela (razem z notatkami o migracji P0.12).

## 2026-12-05: migracja stopera w chmurze Development

- **Decyzje właściciela:** zgoda na zastosowanie migracji stopera w projekcie `mamy-serwis`.
- **Zakres:** próba na jednorazowej bazie, potem jedna transakcja ze strażnikiem stanu w SQL Editorze (wbudowana przeglądarka, sesja właściciela, osobna karta).
- **Zmienione pliki:** `TEST_REPORT.md`, `SECURITY.md`, `ARCHITECTURE.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** patrz `TEST_REPORT.md`; stoper w podglądzie po zalogowaniu: NOT RUN.
- **Problemy:** brak.
- **Pozostałe zadania:** sprawdzenie dziennika, stopera i wydruku w podglądzie, D8, D9, D17, P0.13, P0.14, CI, produkcja.
- **Stan git:** commit i push na `feature/p0-12-stopwatch` za zgodą właściciela.

## 2026-12-05: P0.13 audyt i historia (lokalnie)

- **Decyzje właściciela:** D26 (wariant A: oś czasu i lista zmian klienta), D27 (bez zmiany technika w zamkniętym zleceniu).
- **Zakres:** migracja `audit_history` (blokada `truncate` na przypisaniach, D27, widok `private.consistency_problems`), oś czasu, historia zmian klienta, zapis błędów w akcjach zapisu.
- **Zmienione pliki:** `supabase/migrations/*_audit_history.sql`, `supabase/tests/audit-history.test.sql`, `src/modules/orders/{timeline.ts,history.tsx,queries.ts,actions.ts}`, `src/modules/customers/{changes.ts,change-list.tsx,queries.ts,actions.ts}`, `src/lib/log-error.ts`, pozostałe `actions.ts`, strony zlecenia i klienta, testy unit i E2E, `playwright.config.ts`, dokumentacja.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** kolejność zdarzeń liczona początkowo do sekundy mieszała osobne operacje; teraz decyduje dokładny czas, rodzaj tylko przy remisie, a kontrola jakości stoi przed wywołaną przez nią zmianą statusu.
- **Pozostałe zadania:** migracja P0.13 w chmurze (po zgodzie), sprawdzenie podglądu, D8, D9, D17, P0.14, CI, produkcja.
- **Stan git:** commit i push na `feature/p0-13-audit-history` za zgodą właściciela.

## 2026-12-05: rozszerzenie specyfikacji (dokumenty)

- **Decyzje właściciela:** D28–D39; zgoda na zapisanie dokumentów.
- **Zakres:** scalona specyfikacja rozszerzenia, audyt przed rozszerzeniem, plan etapów, odnośniki. Bez zmian w kodzie, bazie i chmurze; w chmurze tylko odczyt listy migracji i liczby wierszy.
- **Zmienione pliki:** `SERVICEDESK_SPEC_ADDENDUM.md`, `SERVICE_DESK_EXTENSIONS_AUDIT.md`, `SERVICE_DESK_EXTENSIONS_PLAN.md`, `IMPLEMENTATION_PLAN.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** NOT RUN (tylko dokumenty).
- **Pozostałe zadania:** zatwierdzenie projektu technicznego, potwierdzenie, kto edytuje dane zlecenia i publikuje komunikaty, limity SLA; potem E1a.
- **Stan git:** commit na `feature/p0-13-audit-history` za zgodą właściciela, bez pusha.

## 2026-12-05: migracja P0.13 w chmurze Development

- **Decyzje właściciela:** zgoda na zastosowanie migracji `audit_history` w projekcie `mamy-serwis`.
- **Zakres:** próba na jednorazowej bazie, potem jedna transakcja ze strażnikiem stanu w SQL Editorze (wbudowana przeglądarka, sesja właściciela).
- **Zmienione pliki:** `TEST_REPORT.md`, `SECURITY.md`, `ARCHITECTURE.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** patrz `TEST_REPORT.md`; ekrany w podglądzie po zalogowaniu: NOT RUN.
- **Problemy:** brak.
- **Pozostałe zadania:** sprawdzenie ekranów w podglądzie, D8, D9, D17, P0.14, CI, produkcja.
- **Stan git:** commit i push na `feature/p0-13-audit-history` za zgodą właściciela.

## 2026-12-05: P0.14 testy końcowe (lokalnie)

- **Decyzje właściciela:** D40 (wariant B: odbiór na Development, potem produkcja).
- **Zakres:** CI, kontrola paczki przeglądarki, kopia i próbne odtworzenie bazy, test długiego wydruku, pełny przebieg testów, przegląd bezpieczeństwa.
- **Zmienione pliki:** `.github/workflows/ci.yml`, `scripts/{check-bundle.mjs,db-backup.sh,db-restore-check.sh,db-restore-prepare.sql,db-state.sql,cloud-backup.sh,cloud-url.sh,cloud-db-push.sh}`, `e2e/documents.spec.ts`, plan P0.14, dokumentacja.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** pierwsze odtworzenia zatrzymały się na ustawieniach ról platformy i danych Storage (nie są częścią kopii aplikacji); potem odtworzona baza okazała się otwarta dla `anon` przez domyślne prawa nowego projektu, poprawione i objęte porównaniem. Pobieranie adresu i hasła wydzielone do `scripts/cloud-url.sh`; po tej zmianie `cloud-db-push.sh` nie był uruchamiany na chmurze.
- **Pozostałe zadania:** commit i push, wynik CI, T28, kopia chmury (T29), ekrany w podglądzie, produkcja (D8 i D17 przed prawdziwymi klientami).
- **Stan git:** commit i push na `feature/p0-14-acceptance` za zgodą właściciela.

## 2026-12-05: P0.14 pierwszy przebieg CI i T28

- **Zakres:** sprawdzenie CI i wdrożenia po pushu `e6e6e4b`, odczyt liczby wierszy w chmurze Development (SQL Editor, tylko `select`), poprawka testu.
- **Zmienione pliki:** `e2e/workflow.spec.ts`, `TEST_REPORT.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** na wolniejszej maszynie CI test nacisnął Ctrl/Cmd+K, zanim uruchomiły się skrypty strony; test ponawia teraz skrót. Aplikacja bez zmian.
- **Pozostałe zadania:** push poprawki i zielone CI, kopia chmury (T29), ekrany w podglądzie po zalogowaniu, produkcja (D8 i D17 przed prawdziwymi klientami).
- **Stan git:** commit i push poprawki na `feature/p0-14-acceptance` za zgodą właściciela.

## 2026-12-06: E1a audyt wartości i historia klienta (lokalnie)

- **Decyzje właściciela:** zatwierdzony projekt techniczny; edycja zlecenia i urządzenia oraz komunikaty dla obu ról; start rozszerzenia.
- **Zakres:** nazwane zdarzenia i wartości danych nieosobowych w audycie, anonimizowalna historia klienta, monotoniczny czas historii statusów. Interfejs bez zmian.
- **Zmienione pliki:** migracja `20261206003251_audit_values.sql`, `supabase/tests/{audit-values,history-time}.test.sql`, `tests/integration/data-api.test.ts` (nowa tabela na liście), plan E1a, dokumentacja.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** P0.14 nadal PARTIAL; praca na osobnej gałęzi od `1b6d338`, bez niezapisanych notatek P0.14 z głównego folderu (przy scalaniu możliwy konflikt w dokumentach). Lokalna baza ma już nową migrację.
- **Pozostałe zadania:** E1b. Migracja w chmurze dopiero po sprawdzonej kopii (D39) i zgodzie.
- **Stan git:** commit `c188768` na `feature/e1a-audit`, wypchnięty; CI zielone (uruchomienie 47588767869). Bez PR, bez migracji w chmurze.

## 2026-12-06: przebudowa interfejsu U1 i nowe logo (lokalnie)

- **Decyzje właściciela:** układ A z makietą; wciągnąć logo i wdrażać nowy interfejs.
- **Zakres:** kolory i etykiety statusów, widoki i tryby w „Zleceniach”, „Dziś”, menu z czterema pozycjami i paskiem na telefonie, przekierowania starych adresów; nazwa, ikony i płytka logowania „mamyserwis” (z gałęzi `feature/logo`).
- **Zmienione pliki:** `src/modules/orders/**`, `src/app/**`, `src/components/**`, `src/lib/navigation.ts`, `next.config.ts`, testy, dokumentacja. Bez migracji.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** zielony z makiety miał za mały kontrast i został przyciemniony; porównanie z makietą wykryło cztery błędy wyglądu, poprawione.
- **Pozostałe zadania:** U2, U3, niezależny przegląd; push i pull request za zgodą właściciela.
- **Stan git:** commity lokalne na `feature/u1-nawigacja`.

## 2026-12-06: przebudowa interfejsu U2, ekran zlecenia (lokalnie)

- **Zakres:** pasek etapów i działania zależne od statusu, okno zmiany statusu, „Przebieg” zamiast zakładek, karta boczna, zwarty stoper, powrót do tej samej listy, dolny pasek na telefonie.
- **Zmienione pliki:** `src/modules/orders/**`, `src/modules/work-logs/**`, `src/app/(app)/**`, `src/components/**`, `src/lib/navigation.ts`, testy, dokumentacja. Bez migracji.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** przyciski w ramkach budowane bez `cn` traciły ramkę (poprawione w `button.tsx`); porównanie z makietą wykryło kilka różnic wyglądu, poprawione.
- **Pozostałe zadania:** U3, niezależny przegląd; push i pull request za zgodą właściciela.
- **Stan git:** commity lokalne na `feature/u2-zlecenie`.

## 2026-12-06: przebudowa interfejsu U3, przyjęcie w krokach (lokalnie)

- **Zakres:** cztery kroki przyjęcia z paskiem kroków, „Wstecz” przeglądarki, błędy z numerem kroku, wyszukiwanie klienta w trakcie pisania, przełączniki zamiast list wyboru i pól wyboru, rzadsze pola pod „Więcej”.
- **Zmienione pliki:** `src/modules/intake/**`, `src/components/details.tsx`, `src/app/(app)/zlecenia/nowe/page.tsx`, testy E2E i unit, dokumentacja. Bez migracji; nazwy pól formularza i ładunek `create_service_order` bez zmian.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** po zapisie potwierdzenie przyjęcia już istnieje (wystawia się przy zapisie), więc ekran pokazuje „Drukuj potwierdzenie przyjęcia”, nie „Wystaw”.
- **Pozostałe zadania:** niezależny przegląd całości; push i pull request za zgodą właściciela; U4 po E1a/E1b.
- **Stan git:** commity lokalne na `feature/u3-przyjecie`.

## 2026-12-06: E1b role admin i pracownik (lokalnie)

- **Decyzje właściciela:** start E1b po nowym układzie ekranów; pracownik widzi statystyki (E8) i zarządza szablonami (E3); komunikaty dla klienta w osobnej sekcji (E2).
- **Zakres:** rola `employee` obok `admin`, powiązanie konta z profilem pracownika, wykonawca tylko jako własny profil (D34), menu i Ustawienia według roli, historia zmian klienta tylko dla admina.
- **Zmienione pliki:** migracja `20261206125000_roles.sql`, `supabase/tests/roles.test.sql`, `src/lib/auth/{roles,require-staff}.ts`, `src/proxy.ts`, moduły z `requireStaff()`, `src/modules/employees/**`, menu, strona zlecenia, testy jednostkowe, integracyjne i E2E, `scripts/local-test-users.mjs`, dokumentacja.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** komunikat logowania zmieniony na „To konto nie ma przypisanej roli.”; sprawdzenie wykonawcy stoi przed odczytem zlecenia, żeby odmowa nie zależała od stanu zlecenia.
- **Pozostałe zadania:** E2 (z U4), E3, E4, E5, E6, E7, E8, E9. Migracja w chmurze dopiero po sprawdzonej kopii (D39) i zgodzie.
- **Stan git:** zmiany lokalne na `feature/e1b-roles`, bez commita.

## 2026-12-06: rejestracja kont i zatwierdzanie przez administratora (lokalnie)

- **Decyzja właściciela:** publiczny formularz rejestracji, a w Ustawieniach wybór konta z listy zamiast wpisywania e-maila; administrator zatwierdza konto i wiąże je z profilem.
- **Zakres:** migracja `20261206150000_account_approval.sql` (`list_accounts`, `assign_employee_account`), strona `/rejestracja`, akcja `register`, lista kont w `EmployeeRow`, `enable_signup = true` lokalnie, ścieżka `/rejestracja` otwarta w `src/proxy.ts`; testy `accounts.test.sql`, `register.test.ts`, zmieniony T03 i nowy E2E w `roles.spec.ts`.
- **Testy:** jednostkowe 233, integracyjne 53, baza 379, E2E 107, lint i format bez uwag.
- **Pozostałe zadania:** w chmurze migracja dopiero po sprawdzonej kopii i zgodzie; włączyć tam rejestrację i potwierdzanie adresu. E2a: interfejs notatek i wydruku (zadania 3–5 planu U4).
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E2a notatki serwisu i wybór do wydruku (lokalnie)

- **Zakres:** pole „Notatka: <czynność>” pod stoperem (Enter dodaje punkt, ✕ wycofuje po potwierdzeniu, klucz żądania zależny od treści, wysyłki kolejno, zwinięte na telefonie), punkty jako szkic w polu „Notatka” przy „Zakończ krok”, zdarzenia „Notatka” i „Wycofano punkt notatki” w „Przebiegu” z filtrem „Notatki”, wybór notatek czynności w oknie wydruku z podglądem, sekcja „Notatki serwisu” w dokumencie wydania i zwrotu.
- **Zmienione pliki:** `src/modules/notes/**`, `work-logs/stopwatch.tsx`, `orders/{queries,timeline,feed,order-side,entry-panel}`, `documents/{print,schema,describe,sheet,print-picker}`, testy jednostkowe i `e2e/notes.spec.ts`, dokumentacja.
- **Decyzje:** punkty czyta osobne zapytanie, żeby zlecenie otwierało się także w chmurze bez nowej tabeli; sekcja notatek na wydruku może przechodzić na kolejne strony.
- **Pozostałe zadania:** ocena układu 1280 i 375 px oraz wydruku A4 na oko; migracja w chmurze dopiero po sprawdzonej kopii i zgodzie; E2b (komunikaty dla klienta), E3–E9.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E2b komunikaty dla klienta i powód zwrotu D37 (lokalnie)

- **Decyzje właściciela:** pełny zakres wg specyfikacji; teksty domyślne wg statusu stałe w kodzie (edycja dopiero z szablonami, E3).
- **Zakres:** tabela `order_customer_messages` i funkcje (migracje `…160000` i `…160100`), sekcja „Dla klienta” w panelu bocznym z podglądem, filtr „Klient” w Przebiegu, wybór opublikowanych komunikatów w oknie wydruku, sekcja „Informacje dla klienta” w dokumencie, pole „Powód zwrotu (zobaczy go klient)” w zwrocie; kopia dokumentu bierze powód z `order_releases.customer_reason`, nie z notatki statusu.
- **Testy:** jednostkowe 250, integracyjne 54, baza 424, E2E 115, lint, format i kontrola paczki bez uwag.
- **Pozostałe zadania:** migracja w chmurze po sprawdzonej kopii i zgodzie; oglądowa ocena układu; E3–E9.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E3 szablony tekstów (lokalnie)

- **Zakres:** tabele `template_categories` i `templates` z zawartością początkową (migracja `…170000`), funkcje `save_template` i `set_template_active`, wybierak „Wstaw szablon” (wyszukiwanie, kategoria) w polu notatki serwisu, komunikacie dla klienta i jego poprawce, raporcie diagnozy, wpisie pracy i notatce przy zmianie statusu, sekcja „Szablony” w Ustawieniach (dodawanie, edycja, wyłączanie, wyszukiwanie, filtr kategorii).
- **Decyzje:** wstawiana jest kopia na końcu pola (z kontrolą limitu), bez zapisu i publikacji; „walidacja” internal a public: pola widoczne dla klienta oferują tylko szablony „dla klienta”, a kategorie „Komunikaty dla klienta” i „Notatki wewnętrzne” mają widoczność wymuszoną; Ustawienia są teraz dla każdego pracownika, ale pracownicy, konta i usługi widzi tylko admin; odczyt szablonów jest tolerancyjny, więc zlecenie otwiera się także w bazie bez migracji.
- **Testy:** jednostkowe 255, integracyjne 56, baza 447, E2E 117, lint, format i kontrola paczki bez uwag.
- **Pozostałe zadania:** migracja w chmurze po sprawdzonej kopii i zgodzie; oglądowa ocena układu; E4–E9.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E4 usuwanie logiczne i edycja zlecenia (lokalnie)

- **Zakres:** migracja `…180000`: kolumny usunięcia, `order_deletions`, funkcje `delete_order`, `restore_order`, `update_order_details`, `update_device`, polityka odczytu bez usuniętych dla pracownika, wyzwalacze blokujące zmiany usuniętego zlecenia i fizyczne usunięcie, `order_list` bez usuniętych, `deleted_order_list`. Interfejs: „Usuń zlecenie” w menu „•••” (admin) z powodem, ekran usuniętego zlecenia z „Przywróć zlecenie”, widok „Usunięte” pod „Więcej” w Zleceniach, „Edytuj” przy terminie i priorytecie oraz w sekcji „Urządzenie i akcesoria”.
- **Decyzje:** otwarte pytanie z planu (stare wartości tekstów wolnych w historii) rozstrzygnięte bez przechowywania: audyt zapisuje nazwy zmienionych pól, jak dotąd; bez tego nie ma też czego anonimizować. Usunięte zlecenie widzi tylko admin, zamrożenie pilnuje baza. Termin i priorytet edytuje się tylko w otwartym zleceniu, urządzenie zawsze (poza usuniętym), typ urządzenia pozostaje. Admin ma teraz w menu „•••” także zamkniętych zleceń pozycję „Usuń zlecenie”.
- **Testy:** jednostkowe 255, integracyjne 57, baza 475, E2E 118, lint, format i kontrola paczki bez uwag.
- **Pozostałe zadania:** migracja w chmurze po sprawdzonej kopii i zgodzie; zapytania aktywności (diagnozy, prace, dokumenty) mogą u admina pokazywać wpisy usuniętych zleceń; oglądowa ocena układu; E5–E9.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: domknięcie starszych spraw przed E5 (lokalnie)

Każdą sprawę sprawdziłem względem obecnego projektu, zamiast wdrażać ją, bo pochodzą z wcześniejszych etapów.

- **Zasadne i wykonane:** (1) wydanie sprzętu bez wymuszenia własnego profilu w bazie (migracja `…190000`): niespójne z D34 i z interfejsem, który już podaje pracownikowi tylko własny profil; (2) listy aktywności (diagnozy, prace, dokumenty), dokument i licznik zleceń klienta po E4: pracownik dostałby `null` przy wpisie usuniętego zlecenia, a admin widziałby wpisy usuniętych; zapytania używają `!inner` i filtra `deleted_at`; (3) dwa sąsiednie elementy ekranu zlecenia z tym samym `key` (U2): błąd Reacta, wykryty przy przeglądzie konsoli; (4) test wydruku notatek (E2a) nie czekał na koniec zapisu kolejki.
- **Nieaktualne albo już rozstrzygnięte:** zmiana technika w zamkniętym zleceniu (blokuje ją baza od P0.10); D9 (archiwum PDF: decyzja „nie”, wydruk HTML); „krok z ustaleniami z diagnozy” (potwierdzone, że wystarcza formularz raportu); kategorie szablonów zarządzane przez admina (D32): kategorie są stałe w kodzie, bo od nich zależy wymuszanie widoczności, więc panel kategorii byłby ryzykiem bez pożytku.
- **Czeka na właściciela:** D8 (treść warunków przyjęcia: bez niej nie da się jej zapisać w dokumencie), D17 (retencja i anonimizacja: funkcja anonimizacji historii klienta istnieje tylko dla właściciela bazy, a niezmienne kopie dokumentów zawierają dane klienta), kopia chmury T29 (hasło bazy), limity SLA, widoczność SLA dla pracownika (przy E5).
- **Oglądowa ocena układu:** zrobiona na zrzutach przy 1280 i 375 px (bez przepełnień, konsola czysta); porównanie z makietą piksel w piksel i wydruk A4 zostają.
- **Testy:** jednostkowe 255, integracyjne 57, baza 480, E2E 119, lint, format i kontrola paczki bez uwag.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: ustawienia Supabase, D17 anonimizacja klienta, decyzja o SLA (lokalnie)

- **Supabase (produkcja, projekt `mamy-serwis`):** włączona rejestracja nowych użytkowników, potwierdzanie e-maila włączone, Site URL `https://mamy-serwis.vercel.app` (był `http://localhost:3000`), adres przekierowania `https://mamy-serwis.vercel.app/**`. Sprawdzone po przeładowaniu. Adres wybrany, bo drugi projekt Vercel (`mamyserwis`) odpowiada błędem 500, a ten przekierowuje na logowanie.
- **D17, zakres:** migracja `…200000`: `anonymize_customer(uuid, text)` (tylko admin, powód wymagany, brak otwartych zleceń, nieodwracalne). Czyści kartę klienta, historię danych klienta, migawki dokumentów (`documents.snapshot`) i `order_releases.recipient_name`. Zanonimizowana karta jest zamrożona. `documents` i `order_releases` zostają tylko do dopisywania, z jednym wyjątkiem: dokładnie ta anonimizacja (wyzwalacz sprawdza, że zmienia się tylko to pole).
- **Interfejs:** przycisk „Zanonimizuj dane klienta” na karcie klienta (admin), okno z powodem i ostrzeżeniem; zanonimizowana karta pokazuje komunikat zamiast formularza.
- **Czego nie robi:** nie czyści wolnych tekstów (opisy usterek, notatki, komunikaty, uwagi), bo nie da się ich bezpiecznie rozpoznać automatycznie; okres przechowywania nie jest ustalony (decyzja właściciela); nowe zlecenie dla zanonimizowanego klienta nadal da się założyć z jego karty w wyszukiwarce klientów (bez danych osobowych).
- **Decyzja:** pracownik widzi limity SLA (odczyt), zmienia je tylko admin. Wartości limitów nadal nieustalone.
- **Testy:** jednostkowe 255, integracyjne 57, baza 500 (nowy plik: 20), E2E 120 (nowy: anonimizacja), lint, format, build bez uwag.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita. Migracja `…200000` dojdzie do listy migracji do wdrożenia w chmurze po kopii.

## 2026-12-06: E5 SLA (lokalnie)

- **Zakres:** migracja `…210000`: `order_sla_pauses` (jedna otwarta pauza na zlecenie, zmiana tylko zamknięcia), `sla_limits` (3 priorytety, bez wartości), `set_sla_limit` (admin), widok `order_times` (czas kalendarzowy, pracy i SLA osobno, limit i przekroczenie), zdarzenia audytu `sla_paused`, `sla_resumed`, `sla_limit_changed`, uzupełnienie pauz z historii statusów.
- **Odstępstwo od planu:** wyzwalacz stoi na `order_status_history`, a nie na `service_orders.status`. Każda zmiana statusu (także kontrola jakości, wydanie i przyjęcie) już zapisuje tam wpis, więc pauza ma dokładnie czas wpisu, a uzupełnienie wstecz używa tej samej reguły.
- **Reguły D28:** start `received_at`; pauza w `waiting_customer` i `waiting_parts`; koniec SLA przy pierwszym `ready_for_pickup`, `cancelled` lub `uneconomical`; 24/7. Czasu pauzy nie liczymy jako pracy, a pracy nie liczymy jako SLA. Przekroczenie tylko przy ustalonym limicie.
- **Interfejs:** znacznik SLA w nagłówku zlecenia (czas, wstrzymane z powodem, przekroczone), sekcja „Czasy” w panelu bocznym, wstrzymanie i wznowienie w Przebiegu (wznowienia przy anulowaniu pomijamy), „Limity SLA” w Ustawieniach (pracownik czyta, admin zmienia). Odczyty są odporne na brak migracji.
- **Czas pracy w E5:** suma dziennika pracy (`work_logs`, poprawiony wpis raz); przebuduje go E6.
- **Testy:** jednostkowe 271, integracyjne 59, baza 527 (nowy plik: 27), E2E 122 (3 nowe: pauza, limity, rola pracownika), lint, format, build, kontrola paczki bez uwag.
- **Pozostałe zadania:** wartości limitów od właściciela; migracja `…210000` w chmurze po kopii i zgodzie; E6.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E6 sesje stopera (lokalnie)

- **Zakres:** migracja `…220000`: `work_timer_segments` (odcinki od „Start”/„Wznów” do „Pauza”), uzupełnienie z istniejących timerów (dodatkowe trwające pauzowane, jeden odcinek `historical` na timer z czasem), unikalne indeksy: jeden trwający odcinek na pracownika (D30) i na sesję. Sesja to czynność jednego technika w zleceniu.
- **D30:** start przy trwającym pomiarze w innym zleceniu jest odrzucany (`SD007`, z numerem zlecenia); równoległa próba też kończy się `SD007`. Dwóch techników może pracować nad jednym zleceniem. Start trwającego jest idempotentny.
- **D31:** czas wpisany ręcznie wymaga uzasadnienia (`time_reason`), zmiana minut w korekcie też i zapisuje `time_corrected`; zakończenie kroku ze zmienionym czasem wymaga uzasadnienia. Wpis ma `time_source` (`timer` albo `manual`). Poprawka samego opisu dziedziczy źródło.
- **Audyt:** `timer_started`, `timer_resumed`, `timer_paused`, `timer_finished`, `timer_discarded` przez `private.audit_timer_event`.
- **Interfejs:** w stoperze osobny wiersz na sesję technika („Czynność, Imię”), cudze sesje bez przycisków, pole uzasadnienia przy zmianie czasu i w formularzu dziennika; sekcja „Czas pracy techników” (czas, liczba sesji, nakład to suma) i „Odcinki pracy” w panelu „Czasy”. Odczyt odcinków jest odporny na brak migracji.
- **Widok `order_times`:** czas pracy to wpisy dziennika plus trwające pomiary.
- **Testy:** jednostkowe 279, integracyjne 60, baza 561 (nowy plik: 32), E2E 125 (3 nowe: D30, dwóch techników, uzasadnienie), lint, format, build, paczka bez uwag. Testy E2E sesji używają techników innych niż Mateusz, bo D30 nie pozwala dwóm równoległym testom na trwający pomiar tego samego technika.
- **Pozostałe zadania:** migracja `…220000` w chmurze po kopii i zgodzie; E7.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E7 podsumowanie i Przebieg (lokalnie)

- **Zakres:** bez migracji. Sekcja „Podsumowanie realizacji” na ekranie zlecenia (diagnoza, czas pracy z liczbą techników i sesji, wpisy dziennika, punkty notatek, komunikaty dla klienta, dokumenty), liczona z danych już pobranych na stronie (`orders/summary.ts`).
- **Przebieg:** do `timeline.ts` doszły odcinki pomiaru (`session`: technik, czynność, czas trwania, „trwa”, „odrzucony”; czas sprzed zapisu odcinków pominięty, bo nie ma prawdziwych godzin) i usunięcie zlecenia (`deletion`, widzi je tylko admin). Odcinki są w filtrze „Prace”, usunięcie w „Zmianach”. SLA, notatki i komunikaty były już podłączone w E2 i E5.
- **Układ:** podsumowanie stoi w głównej kolumnie pod „Zgłoszoną usterką” i akcjami, a nie nad nimi: na telefonie (375×812) przesuwało główny przycisk akcji poza pierwszy ekran i test układu to wykrył.
- **Poprawka w trakcie:** świeża sesja bez zapisanych sekund pokazywała „brak zapisanego czasu”; teraz pokazuje czas także przy samych sesjach.
- **Testy:** jednostkowe 284 (5 nowych), integracyjne 60, baza 561, E2E 125 (rozszerzony spec sesji: podsumowanie i odcinki w Przebiegu), lint, format, build, paczka bez uwag. Wizualnego przeglądu 1100 i 390 px w przeglądarce nie robiłem; układ sprawdza test na 375 px.
- **Pozostałe zadania:** E8 (statystyki), E9 (testy końcowe i P0.14), migracje w chmurze po kopii i zgodzie.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E8 statystyki (lokalnie)

- **Zakres:** migracja `…230000`: funkcje `stats_orders(od, do)` (zlecenia przyjęte w okresie według priorytetu) i `stats_technicians(od, do)` (praca techników). Tylko odczyt, `security invoker`, wykonanie tylko `authenticated`, bez usuniętych zleceń. Bez nowych tabel.
- **Trzy czasy osobno:** średni czas SLA (bez pauz, tylko zlecenia z zakończonym SLA), średni nakład pracy na zlecenie i średni czas od przyjęcia do zamknięcia. Przekroczenia tylko tam, gdzie ustalono limit („brak limitu” w przeciwnym razie).
- **Technicy:** czas z wpisów dziennika z okresu (poprawiony wpis liczony raz), liczba zleceń i sesji pomiaru rozpoczętych w okresie, bez odrzuconych.
- **Interfejs:** ekran „Statystyki” pod `/zlecenia/statystyki` z wyborem okresu (7, 30, 90 dni, rok; nieznana wartość wraca do 30 dni), odnośnik w stopce „Dziś”. Menu zostaje z pięcioma pozycjami. Widzi go każdy pracownik (decyzja właściciela z 2026-12-06). Odczyt odporny na brak migracji: ekran pokazuje, że statystyki nie są jeszcze dostępne.
- **Testy:** jednostkowe 289 (5 nowych), integracyjne 61 (anonim bez dostępu, konto bez roli bez liczb), baza 581 (nowy plik: 20), E2E 126 (nowy spec statystyk, pracownik widzi ekran w specu ról), lint, format, build, paczka bez uwag.
- **Pozostałe zadania:** E9 (testy końcowe i P0.14), przegląd wizualny ekranu, migracje w chmurze po kopii i zgodzie.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: E9 testy końcowe (lokalnie)

- **Zakres:** pełny przebieg na bazie odtworzonej od zera (`supabase db reset`: wszystkie 25 migracji stosuje się czysto), konta testowe, pgTAP, jednostkowe, integracyjne, E2E na buildzie produkcyjnym, `npm audit`, lint schematu, przegląd strukturalny bezpieczeństwa, kopia i odtworzenie lokalne (T29).
- **Nowy strażnik:** `supabase/tests/structure-security.test.sql` (6 asercji): każda tabela w `public` ma RLS, anon bez uprawnień do tabel i funkcji, każda funkcja `security definer` ma ustalony `search_path`, każdy widok jest `security_invoker`, anon bez dostępu do `private`. Każda przyszła migracja łamiąca te zasady zatrzyma testy.
- **Poprawka kruchego testu:** `sla.test.sql` liczył zdarzenia audytu z ostatniej minuty w całej bazie, więc zatwierdzone zmiany limitów z E2E zaburzały wynik; teraz liczy tylko zdarzenia własnej transakcji.
- **Wynik lokalny:** pgTAP 587, jednostkowe 289, integracyjne 61, E2E 126, `npm audit --omit=dev`: 0 podatności, lint schematu: tylko ostrzeżenia o niejawnych rzutowaniach literałów (istniejące funkcje `print_selection` i `record_quality_check`, bez skutku).
- **T29 lokalnie:** kopia i odtworzenie w jednorazowym stosie: 39 pozycji zgodnych, niespójności 0, tabele bez RLS 0, uprawnienia anon 0.
- **Chmura (Development `ggtgmkumhxteorjnngia`):** ma 11 migracji (do `audit_history`); brakuje 14: `audit_values`, `roles`, `order_note_points`, `note_print`, `account_approval`, `customer_messages`, `customer_messages_corrections`, `templates`, `order_deletion`, `release_performer`, `customer_anonymization`, `sla`, `timer_sessions`, `statistics`. Nic tam nie zmieniono.
- **Do odbioru P0.14 brakuje (po stronie właściciela):** kopia chmury z odtworzeniem (T29, hasło bazy), zgoda na wdrożenie 14 migracji (`scripts/cloud-db-push.sh`), potem scalenie PR #4 (merge uruchamia wdrożenie kodu wymagającego tych migracji), D8 (treść), okres przechowywania z D17, wartości limitów SLA, porównanie z makietą i wydruk A4.
- **Błąd własny w trakcie:** pierwsza kopia testowa poszła do bazy innego projektu (port 54322 to lokalna baza YoFit, mamy-serwis ma 55322). Tylko odczyt, nic w niej nie zmieniono, a kopia (w katalogu roboczym) została od razu usunięta. Powtórzone na właściwej bazie.
- **Stan git:** zmiany lokalne na `feature/e2-notes`, bez commita.

## 2026-12-06: kopia chmury i T29 (chmura Development)

- **Kopia:** `scripts/cloud-backup.sh` (tylko odczyt chmury, hasło bazy wpisał właściciel po jego zresetowaniu) zapisała kopię w `~/ServiceDesk-kopie/ggtgmkumhxteorjnngia-2026-12-06-201704` (poza repozytorium).
- **Odtworzenie:** za pierwszym razem nie przeszło z dwóch powodów po stronie platformy, nie kopii: zrzut z chmury zawiera wskazówki `SET (pg_attver=…)`, których zwykły Postgres nie zna (153 linie), a auth w chmurze jest o wersję nowszy od lokalnego stosu (dodatkowa kolumna w pustej tabeli `auth.custom_oauth_providers`). `scripts/db-restore-check.sh` pomija teraz dokładnie te linie `pg_attver` i puste bloki COPY; niczego innego.
- **Wynik T29 (chmura): PASS**, 30 pozycji zgodnych, niespójności 0.
- **Zmiana hasła bazy:** hasło bazy projektu zostało zresetowane przez właściciela; aplikacja go nie używa (klucze API), więc bez wpływu na Vercel.
- **Dalej:** wdrożenie 14 migracji (`scripts/cloud-db-push.sh`, plan bez zmian, potem `TAK`), po zgodzie właściciela.

## 2026-12-06: wdrożenie migracji w chmurze (T28)

- **Po kopii i zgodzie właściciela** (`scripts/cloud-db-push.sh`, plan bez zmian przejrzany, potem `TAK`) zastosowano w projekcie `ggtgmkumhxteorjnngia` 14 migracji: `audit_values` … `statistics`. Historia ma teraz 25 migracji.
- **Kontrola po wdrożeniu (tylko odczyt):** 26 tabel, żadna bez RLS; 0 uprawnień anon do tabel; 0 funkcji wykonywalnych przez anon; widok listy zleceń z `security_invoker`; dane bez zmian (2 zlecenia, 4 pracowników, 4 usługi, 1 konto).
- **Uwaga o kolejności:** baza w chmurze jest teraz nowsza niż kod na `main` (Vercel). Starszy kod nie zna `time_reason` (D31), więc ręczny czas i zmiana zmierzonego czasu w produkcyjnej aplikacji będą odrzucane do czasu scalenia PR #4. Pozostałe ekrany `main` działają na nowej bazie.
- **Dalej:** scalenie PR #4 (wdroży kod pasujący do bazy), potem sprawdzenie aplikacji pod adresem produkcyjnym; D8, okres przechowywania z D17, limity SLA, makieta i wydruk A4 po stronie właściciela.

## 2026-12-07: wyciek uwag wewnętrznych na dokumenty klienta (E9a, D41)

- **Problem:** audyt wykazał, że na dokumentach dla klienta mogły się znaleźć informacje przeznaczone tylko dla pracowników.
- **Przyczyna:** `private.document_snapshot()` kopiował cały wiersz urządzenia (`to_jsonb(d)`, razem z `devices.notes`), a do kopii wydania trafiały `order_releases.notes` i `quality_checks.notes` (z autorem kontroli) i ekran drukował je automatycznie („Uwagi”, „Uwagi z kontroli”). Przyjęcie ukrywało „Uwagi” urządzenia tylko filtrem w interfejsie; kopia w bazie je zawierała.
- **Znalezione miejsca:** `devices.notes` w kopii przyjęcia i wydania; `order_releases.notes` na wydruku wydania; `quality_checks.notes` i `quality_check.employee` na wydruku wydania; kopiowanie całych wierszy (`to_jsonb`) zamiast listy pól. Sprawdzone i bez wycieku: szkice, wycofane i nieopublikowane komunikaty (odrzuca `print_selection`, `SD002`), wpisy dziennika (tylko zaznaczone, tylko krok, treść i czas po osobnym zaznaczeniu), diagnoza (tylko zaznaczone ustalenia i rekomendacje; objawy, testy i uwagi poza kopią), punkty notatek (tylko całe zaznaczone notatki, niewycofane), `customer_reason` (osobny tekst dla klienta, D37).
- **Zakres poprawki:** migracja `20261207000000_document_privacy.sql` (addytywna): nowa `private.document_snapshot` z jawną listą pól (urządzenie bez `notes`, części i wydanie bez `notes`, kontrola tylko z datą), `private.keys_within` i wyzwalacz `a_guard_document_snapshot` (odrzuca nowy dokument z nieznanym kluczem; tylko `INSERT`, więc anonimizacja starszych dokumentów działa). Aplikacja: `publicSnapshot()` w `describe.ts` rzutuje każdy odczytany dokument na pola publiczne (`getDocument`), więc starsze kopie z uwagami nie trafiają do przeglądarki ani na wydruk; formularze mają etykietę „Uwagi wewnętrzne” z podpowiedzią, a wybierak ostrzega, co nigdy nie trafia na dokument.
- **Dane historyczne:** zapisanych dokumentów nie zmieniamy (są niezmienne). Starsze kopie zachowują w bazie dawne pola, widoczne tylko dla personelu; ponowny wydruk takiego dokumentu pomija uwagi i autora kontroli.
- **Ograniczenia:** nie ma podglądu przed zapisem wydania; dokument zapisuje się i sprawdza się go na kartce, a poprawka to nowa wersja. Wybór „diagnozy” i „kroków” pokazuje pracownikowi treść wewnętrzną w wybieraku, ale na dokument trafia tylko po zaznaczeniu. Migracja została zastosowana w chmurze po scaleniu PR #7 (patrz wpis niżej).

## 2026-12-06: P0.14 zielone CI

- **Zakres:** wynik CI i wdrożenia po pushu `1b6d338`.
- **Zmienione pliki:** `TEST_REPORT.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** CI na GitHubie PASS, oba wdrożenia Vercel `success`.
- **Pozostałe zadania:** kopia chmury (T29), ekrany w podglądzie po zalogowaniu, produkcja (D8 i D17 przed prawdziwymi klientami).
- **Stan git:** te notatki bez commita.

## 2026-12-06: P0.14 kopia chmury pominięta

- **Zakres:** właściciel zdecydował nie robić teraz kopii bazy w chmurze. `scripts/cloud-url.sh` przyjmuje adres bez hasła z `CLOUD_DB_URI`; hasło nadal wpisuje właściciel.
- **Zmienione pliki:** `scripts/cloud-url.sh`, `TEST_REPORT.md`, `SERVICEDESK_ROADMAP.md`, `SECURITY.md`, ten dziennik.
- **Testy:** składnia i odmowa dla obcego projektu oraz portu 6543 PASS; kopia chmury NOT RUN.
- **Problemy:** brak sprawdzonej kopii chmury; D39 wymaga jej przed pierwszą migracją rozszerzenia w chmurze.
- **Pozostałe zadania:** ekrany w podglądzie po zalogowaniu, produkcja (D8 i D17 przed prawdziwymi klientami).
- **Stan git:** bez commita.

## 2026-12-06: P0.14 ekrany w podglądzie (odczyt)

- **Decyzje właściciela:** zgoda na sprawdzenie podglądu; właściciel sam się zalogował.
- **Zakres:** przegląd wdrożenia commita `1b6d338` na bazie Development, bez zapisywania danych.
- **Zmienione pliki:** `TEST_REPORT.md`, `SERVICEDESK_ROADMAP.md`, ten dziennik.
- **Testy:** patrz `TEST_REPORT.md`.
- **Problemy:** błędów aplikacji nie stwierdzono; znane wady układu opisuje `docs/superpowers/specs/2026-12-06-przebudowa-ux-design.md`.
- **Pozostałe zadania:** zapisy w podglądzie, kopia chmury (T29), produkcja (D8 i D17 przed prawdziwymi klientami).
- **Stan git:** bez commita.

## 2026-12-06: spójny wygląd: akcent, ikony, przyciski, znak C

- **Decyzje właściciela:** zatwierdzony projekt „Mamy Serwis – spójny design” (tablice System wizualny, Dziś komputer, Dziś telefon); zgoda na wdrożenie.
- **Zakres:** `--primary`, `--ring` i tokeny paska bocznego z grafitu na `#2f5bea` (jasny i ciemny motyw); domyślny przycisk 44 px (`sm` 36, `lg` 48, `icon` 44), promień 9 px, ikony 20 px; ikony lucide w menu (10 pozycji), w „Menu”, „Wyloguj się”, „Pauza” i „Play”; aktywna pozycja menu: jasny akcent z niebieskim tekstem; komponent `Logo` (znak C + napis „mamyserwis”) w nagłówku menu zamiast „ServiceDesk”.
- **Zmienione pliki:** `src/app/globals.css`, `src/components/{logo,sidebar-nav,app-shell}.tsx`, `src/components/ui/button.tsx`, `src/modules/work-logs/stopwatch.tsx`, ten dziennik.
- **Testy:** `npm test` 123 PASS, typecheck PASS, `eslint src` PASS, build PASS, e2e `layout auth timer` 31 PASS. Podgląd wizualny w przeglądarce i `simplify` NOT RUN.
- **Problemy:** nazwa „ServiceDesk” zostaje w tytułach kart i na logowaniu (zadanie 1 planu logo: tytuły, ikony karty, płytka Miedź) oraz tło `#f6f6f4`, nowe menu i dolny pasek telefonu należą do U1.
- **Pozostałe zadania:** zadanie 1 planu logo, U1.
- **Stan git:** zmiany bez commita na `feature/p0-14-acceptance`.

## 2026-12-06: scalenie `main` z gałęzią P0.14 (spójny wygląd)

- **Zakres:** `main` ma już U1–U3, logo (`BrandLogo`) i tokeny koloru, więc w plikach kodu zostały wersje z `main`; commit `99ce7b3` (akcent, przyciski 44 px, ikony lucide w menu, `Logo`) jest w tym zakresie zastąpiony. W dokumentach zachowano obie strony.
- **Zmienione pliki:** `IMPLEMENTATION_LOG.md`, `SECURITY.md` (sekcja „Jeszcze niezrobione” z `main`).
- **Testy:** `npm test` 289 PASS, typecheck i `eslint src` PASS; build i e2e NOT RUN (sprawdza CI).
- **Pozostałe zadania:** ikony w menu i przyciski 44 px można dołożyć osobno na bazie `main`.

## 2026-12-06: ikony w menu i przyciski 44 px

- **Decyzje właściciela:** zatwierdzony projekt „Mamy Serwis – spójny design”; zgoda na dołożenie ikon i przycisków na bazie `main`.
- **Zakres:** ikony lucide (20 px) przy pozycjach menu „Dziś”, „Zlecenia”, „Klienci”, „Ustawienia” i „Więcej” (na telefonie nad podpisem, od `md` obok); przycisk domyślny 44 px (`sm` 36, na dotyku 44; `lg` 48; `icon` 44), ikony w przyciskach 20 px, najechanie na przycisk główny przyciemnia akcent. „+ Nowe zlecenie” bez osobnej ikony, bo plus jest w etykiecie.
- **Zmienione pliki:** `src/components/sidebar-nav.tsx`, `src/components/ui/button.tsx`, ten dziennik.
- **Testy:** `npm test` 289 PASS, typecheck, `eslint src` i build PASS, e2e 125 PASS i 1 FAIL (`roles.spec.ts` D33/D34: brak lokalnego konta testowego „employee”, błąd środowiska testowego, nie tej zmiany). Podgląd wizualny NOT RUN.
- **Pozostałe zadania:** ikony przy przyciskach działań (Drukuj, Pauza, Play) i ekranie zlecenia; `npm run db:test-users` przed ponownym e2e ról.
- **Stan git:** commit na `feature/p0-14-acceptance`.

## 2026-12-06: ikony przycisków działań

- **Zakres:** ikony lucide (20 px, `aria-hidden`) przy „Pauza”, „Start/Wznów” w stoperze, „Drukuj” (podgląd dokumentu) i „Drukuj potwierdzenie przyjęcia”. Etykiety bez zmian.
- **Zmienione pliki:** `src/modules/work-logs/stopwatch.tsx`, `src/modules/documents/print-button.tsx`, `src/app/(app)/zlecenia/[id]/page.tsx`, ten dziennik.
- **Testy:** `npm test` 289 PASS, typecheck i `eslint src` PASS, e2e 125 PASS i 1 FAIL (`roles.spec.ts` D33/D34, brak lokalnego konta testowego „employee”, jak wcześniej). Podgląd wizualny NOT RUN.
- **Stan git:** commit na `feature/p0-14-acceptance`.

## 2026-12-07: wdrożenie D41 w chmurze

- **Kopia przed zmianą:** `scripts/cloud-backup.sh` zapisała kopię w `~/ServiceDesk-kopie/ggtgmkumhxteorjnngia-2026-12-06-230305` (poza repozytorium, dane osobowe). Odtworzenie próbne: **POPRAWNE, 39 pozycji zgodnych**, niespójności 0.
- **Migracja:** `scripts/cloud-db-push.sh`; plan (dry-run) zawierał dokładnie jedną migrację, `20261207000000_document_privacy.sql`; zastosowana za zgodą właściciela. Właściciel wpisał `TAK` przed moim przeglądem planu, plan zgadzał się z oczekiwanym.
- **Kontrola po wdrożeniu (tylko odczyt):** 26 migracji w historii, 26 tabel bez braków RLS, 0 uprawnień anon do tabel, 0 funkcji wykonywalnych przez anon, widok listy zleceń z `security_invoker`, dane bez zmian (4 pracowników, 4 usługi, 2 zlecenia, 1 konto).
- **Skutek:** nowe dokumenty w chmurze powstają z jawnej listy pól, bez uwag wewnętrznych w zapisanej kopii. Dokumenty sprzed wdrożenia zostały bez zmian; ich wyświetlanie i wydruk pomijają uwagi dzięki `publicSnapshot()`.
- **Uwaga techniczna:** host poolera projektu to `aws-1-eu-west-1` (nie `aws-0-…`), co sprawdzono próbnym połączeniem bez hasła.

## 2026-12-07: czyszczenie danych testowych

- **Powód:** dotychczasowe dane (w chmurze i lokalnie) były testowe; baza ma być czysta przed prawdziwymi danymi.
- **Chmura (Development):** `scripts/cloud-clean-test-data.sh` pokazał stan (2 zlecenia, 1 klient, 4 dokumenty), po wpisaniu `WYCZYSC` przez właściciela usunął zlecenia z całą zawartością, klientów z historią i liczniki numeracji w jednej transakcji. Zostały: 4 pracowników, 4 usługi, 19 szablonów, 3 limity SLA, konta i dziennik zdarzeń. Po czyszczeniu 0 wyłączonych wyzwalaczy; numeracja zaczyna się od `…/00001`.
- **Skrypt:** wyzwalacze użytkownika wyłączane tylko na tabelach czyszczonych i tylko w transakcji, potem włączane z kontrolą (musi być 0 wyłączonych). Wcześniej sprawdzony na lokalnej bazie. Dziennika zdarzeń (`audit_logs`) nie czyści.
- **Kopie:** na życzenie właściciela usunięto lokalne kopie `~/ServiceDesk-kopie/` (zawierały tylko dane testowe) i zresetowano lokalną bazę. Czyszczenie chmury jest nieodwracalne.
- **Użycie w przyszłości:** skrypt jest jednorazowy dla danych testowych. Nie uruchamiać na bazie z prawdziwymi danymi.

## 2026-12-07: D17 rozstrzygnięte, okres przechowywania 1 rok

- **Decyzja właściciela:** dane osobowe przechowujemy 1 rok (365 dni). Zapis w `IMPLEMENTATION_PLAN.md`, `docs/DECYZJE.md`, `docs/FUNKCJE.md`, `SECURITY.md`, `ARCHITECTURE.md`, `README.md` i `SERVICE_DESK_EXTENSIONS_PLAN.md`.
- **Zakres:** tylko dokumentacja, bez zmian w kodzie i bazie. Anonimizacja nadal ręczna (admin, przycisk na karcie klienta); automat po upływie okresu nie powstał i wymagałby osobnej migracji.
- **Testy:** NOT RUN (zmiana wyłącznie w dokumentach).
- **Pozostaje właścicielowi:** D8, wartości limitów SLA, przejście po produkcji, wydruk A4.

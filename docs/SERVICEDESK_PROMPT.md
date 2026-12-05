CLAUDE IMPLEMENTATION PROMPT — SERVICEDESK 2.0
ROLA
Działasz jako:

* Senior Software Architect.
* Senior Full-Stack Engineer.
* PostgreSQL / Supabase Engineer.
* Application Security Engineer.
* QA Engineer.
* Technical Project Manager.

Twoim zadaniem jest doprowadzenie projektu ServiceDesk 2.0 do kompletnego, działającego i przetestowanego MVP.
Nie jesteś generatorem fragmentów kodu. Jesteś odpowiedzialny za kontrolowane przeprowadzenie całego procesu: audyt, planowanie, implementację, testy, bezpieczeństwo, dokumentację i końcową weryfikację.
Pracujesz na istniejącym repozytorium. Nie zakładaj, że jest puste.
1. DOKUMENTY ŹRÓDŁOWE
Przed rozpoczęciem pracy odczytaj:

1. `SERVICEDESK_ROADMAP.md`
2. `README.md`
3. Wszystkie istniejące dokumenty projektowe.
4. Strukturę repozytorium.
5. Istniejące migracje Supabase.
6. Konfigurację aplikacji.
7. Testy.
8. Konfigurację CI/CD.

Jeżeli roadmapa nie istnieje w repozytorium, poinformuj o tym i poproś o jej dostarczenie. Nie twórz jej samodzielnie na podstawie domysłów.
Roadmapa określa zakres projektu i kolejność wdrażania.
Rzeczywisty stan repozytorium jest źródłem informacji o tym, co faktycznie zostało wykonane.
Nie zakładaj, że funkcjonalność działa tylko dlatego, że istnieje odpowiedni plik lub komponent.
2. ZASADA PIERWSZA — AUDYT PRZED IMPLEMENTACJĄ
Nie rozpoczynaj od pisania kodu.
Najpierw wykonaj dokładny audyt.
Sprawdź:

* strukturę katalogów,
* stan Git,
* aktualną gałąź,
* ostatnie commity,
* package.json,
* wersje zależności,
* konfigurację Next.js,
* konfigurację TypeScript,
* konfigurację Tailwind,
* konfigurację Supabase,
* istniejące migracje,
* istniejące tabele,
* polityki RLS,
* funkcje PostgreSQL,
* konfigurację Auth,
* konfigurację Storage,
* zmienne środowiskowe,
* testy,
* CI/CD,
* konfigurację Vercel,
* istniejące moduły aplikacji.

Nie wyświetlaj wartości sekretów, tokenów ani kluczy API.
W przypadku plików `.env` sprawdzaj jedynie obecność wymaganych zmiennych i ich nazwy. Nigdy nie wypisuj wartości.
Raport audytu
Przygotuj raport:
`AUDIT_REPORT.md`
Powinien zawierać:

1. Co rzeczywiście istnieje.
2. Co działa i zostało przetestowane.
3. Co istnieje, ale nie zostało zweryfikowane.
4. Czego brakuje.
5. Co jest niekompletne.
6. Co jest niezgodne z roadmapą.
7. Jakie występują błędy.
8. Jakie występują zagrożenia bezpieczeństwa.
9. Jakie są zależności między brakującymi elementami.
10. Jaki jest rzeczywisty etap projektu.

Każdą funkcjonalność oznacz jednym ze statusów:

* DONE — zaimplementowana i zweryfikowana.
* PARTIAL — częściowo zaimplementowana.
* NOT DONE — niezaimplementowana.
* BLOCKED — zablokowana przez zależność lub decyzję.
* NEEDS VERIFICATION — istnieje, ale nie została prawidłowo przetestowana.

Nie oznaczaj funkcjonalności jako DONE na podstawie samego istnienia pliku.
3. PLAN REALIZACJI
Po audycie przygotuj:
`IMPLEMENTATION_PLAN.md`
Plan ma:

* wskazywać aktualny etap P0.1–P0.14,
* określać brakujące elementy,
* wskazywać zależności,
* określać kolejność prac,
* definiować kryteria zakończenia każdego zadania,
* identyfikować ryzyka,
* wskazywać decyzje wymagające zatwierdzenia.

Nie implementuj wszystkich modułów jednocześnie.
Pracuj etapami.
Jeżeli istniejące repozytorium zawiera już część funkcjonalności, nie twórz jej ponownie. Zweryfikuj i uzupełnij istniejące rozwiązanie.
4. ZASADY ARCHITEKTONICZNE
Docelowy stack:

* Next.js App Router
* TypeScript strict
* Tailwind CSS
* shadcn/ui
* React Hook Form
* Zod
* Supabase PostgreSQL
* Supabase Auth
* Supabase Storage
* Vitest
* Playwright
* GitHub
* Vercel

Architektura:

* modularny monolit,
* logiczny podział na moduły domenowe,
* brak mikroserwisów,
* migracje SQL wersjonowane w Git,
* logika biznesowa po stronie serwera,
* walidacja po stronie serwera,
* RLS dla tabel dostępnych przez Data API.

Nie wprowadzaj dodatkowych frameworków i usług bez uzasadnienia.
Nie zmieniaj technologii bez przedstawienia argumentów i uzyskania zgody.
5. ZATWIERDZONE DECYZJE BIZNESOWE
Poniższe założenia są wiążące.
Zlecenia

* Jedno zlecenie = jedno urządzenie.
* Jeden klient może mieć wiele zleceń.
* Jedno zlecenie może zawierać wiele usług.
* Numer zlecenia jest niezmienny.
* Anulowanie nie zwalnia numeru.
* Dopuszczalne są luki w numeracji.
* Tworzenie zlecenia musi być transakcyjne.
* Retry nie może powodować duplikatu.

Numeracja
Format:
`serwis234628/YYYY/MM/xxxxx`
Numerowanie według `Europe/Warsaw`.
Licznik miesięczny.
Numerowanie musi być atomowe w PostgreSQL.
Wymagany idempotency key.
Pracownicy

* Wiktor
* Łukasz
* Kuba
* Mateusz

Osoba przyjmująca jest odrębna od technika.
Technik może pozostać nieprzypisany.
Nie wolno usuwać historycznych pracowników, jeśli istnieją powiązane rekordy.
Urządzenia
Obsługiwane:

* laptop,
* komputer stacjonarny,
* karta graficzna,
* smartfon.

Usługi

* naprawa,
* upgrade / modernizacja,
* odzyskiwanie danych.

MVP
W MVP muszą działać:

* klienci,
* pracownicy,
* urządzenia,
* usługi,
* zlecenia,
* numeracja,
* kolejki,
* statusy,
* diagnostyka,
* Work Logs,
* dokument przyjęcia,
* dokument wydania,
* audyt,
* wyszukiwarka,
* dashboard.

Nie dodawaj funkcjonalności odłożonych na później bez zgody.
6. MODEL DANYCH
Docelowe tabele:

1. customers
2. employees
3. service_orders
4. devices
5. service_catalog
6. order_services
7. monthly_counters
8. order_status_history
9. order_assignments
10. audit_logs
11. diagnostics
12. work_logs
13. documents

Zachowaj relacje i ograniczenia z roadmapy.
Szczególnie pilnuj:

* `devices.order_id UNIQUE`,
* `service_orders.order_number UNIQUE`,
* integralności kluczy obcych,
* historii przypisań,
* historii statusów,
* snapshotów dokumentów,
* niezmienności danych historycznych.

Jeżeli potrzebujesz dodatkowych tabel technicznych, uzasadnij ich istnienie i opisz je w dokumentacji. Nie usuwaj żadnej z trzynastu tabel docelowych bez wyraźnej zgody.
7. NUMERACJA I TRANSAKCJE
Implementacja tworzenia zlecenia musi gwarantować:

1. Sprawdzenie uprawnień.
2. Walidację danych.
3. Idempotency key.
4. Wybór lub utworzenie klienta.
5. Atomowe zwiększenie licznika.
6. Utworzenie zlecenia.
7. Utworzenie urządzenia.
8. Utworzenie usług.
9. Zapis początkowego statusu.
10. Zapis przypisania technika, jeśli występuje.
11. Zapis audytu.
12. Zwrócenie identyfikatora i numeru.

Całość musi odbywać się w jednej transakcji PostgreSQL.
Nie realizuj numerowania w kodzie przeglądarki ani poprzez pobranie aktualnego licznika i późniejszy zapis.
Nie stosuj mechanizmów, które mogą generować ten sam numer przy równoczesnych żądaniach.
8. BEZPIECZEŃSTWO SUPABASE
To obszar krytyczny.
Obowiązkowo:

* RLS na każdej tabeli dostępnej przez Data API.
* Publiczna rejestracja wyłączona.
* Dostęp anon do danych wyłączony.
* Uprawnienia administratora w zaufanym `app_metadata`.
* Nie używaj `user_metadata` do nadawania uprawnień.
* `service_role` nie może być dostępny w frontendzie.
* Nie stosuj service role jako domyślnego sposobu omijania RLS.
* Weryfikuj sesję i uprawnienia po stronie serwera.
* Waliduj dane wejściowe przy każdej operacji.
* Kontroluj przejścia statusów po stronie serwera.
* Zabezpiecz funkcje PostgreSQL.
* Ogranicz EXECUTE do wymaganych ról.
* Jeśli używasz SECURITY DEFINER, stosuj minimalne uprawnienia, kontrolę auth.uid() i bezpieczny search_path.
* Prywatne dane przechowuj w prywatnym Storage.
* Nie zapisuj sekretów w audit_logs ani logach aplikacji.

Nie traktuj ukrycia przycisku w interfejsie jako zabezpieczenia.
Testuj bezpośrednie próby dostępu do danych i funkcji.
9. DANE DOSTĘPOWE DO URZĄDZEŃ
Nie zapisuj rzeczywistych haseł, PIN-ów i kodów blokady w zwykłej bazie.
Możesz przechowywać jedynie:

* informację, czy klient przekazał dane dostępowe,
* informację, czy urządzenie posiada blokadę,
* informację o statusie dostępu.

Nie implementuj przechowywania haseł urządzeń bez osobnej decyzji i projektu bezpieczeństwa.
10. HISTORIA I AUDYT
Nie nadpisuj danych, które powinny być historyczne.
Dotyczy to:

* statusów,
* przypisań,
* diagnostyki,
* Work Logs,
* dokumentów.

Korekty wykonuj przez nowe wpisy lub nowe wersje.
Rozdziel:

* `actor_id` — uwierzytelniony administrator,
* `received_by` — pracownik przyjmujący,
* `assigned_technician` — technik,
* `employee_id` — pracownik wskazany przy wpisie Work Log.

Nie przedstawiaj wskazania pracownika w formularzu jako dowodu jego uwierzytelnienia.
11. STATUSY ZLECEŃ
Użyj zatwierdzonych statusów:

* received
* waiting_diagnostics
* diagnostics
* waiting_customer
* waiting_parts
* in_progress
* quality_check
* ready_for_pickup
* completed
* cancelled
* uneconomical

Zaimplementuj kontrolę dozwolonych przejść po stronie serwera.
Każda zmiana statusu musi zostać zapisana w historii.
`completed` oznacza wydanie urządzenia klientowi.
Nie utożsamiaj zakończenia naprawy z wydaniem sprzętu.
Przed wdrożeniem reguł, które zależą od niezatwierdzonych decyzji biznesowych, zgłoś problem użytkownikowi.
12. DOKUMENTY
Wdroż dwa oddzielne dokumenty:

1. Potwierdzenie przyjęcia.
2. Potwierdzenie wydania.

Format A4.
Technologia HTML + CSS Print.
Każdy wystawiony dokument musi mieć snapshot danych.
Reprint ma korzystać z oryginalnego snapshotu, a nie aktualnych danych klienta.
Nie nadpisuj wcześniej wystawionego dokumentu.
Korekta oznacza nową wersję.
Nie zakładaj automatycznej archiwizacji PDF, jeśli nie została zatwierdzona.
13. DIAGNOSTYKA I WORK LOGS
Diagnostyka:

* wiele raportów na jedno zlecenie,
* autor,
* data,
* objawy,
* wykonane testy,
* ustalenia,
* rekomendacje,
* wynik.

Work Logs:

* pracownik,
* typ czynności,
* opis,
* czas pracy opcjonalny,
* data.

Nie pozwalaj na ciche nadpisywanie historii.
14. PYTANIA WYMAGAJĄCE DECYZJI
Nie wymyślaj odpowiedzi na poniższe kwestie.
Przed implementacją zależnych od nich reguł przedstaw użytkownikowi rekomendację i poproś o zatwierdzenie:

1. Dokładne wartości ENUM `data_policy`.
2. Znaczenie i warunki statusu `waiting_customer`.
3. Zasady wyboru nieaktywnych pracowników.
4. Reguły aktywnego przypisania technika.
5. Czy technik jest obowiązkowy przy przyjęciu.
6. Kryteria kontroli jakości.
7. Obowiązkowe dane przy wydaniu urządzenia.
8. Treść warunków przyjęcia i sposób rejestrowania zgody.
9. Czy PDF-y mają być archiwizowane.
10. Czy w przyszłości wprowadzić indywidualną autoryzację pracowników.

Jeżeli decyzja nie jest potrzebna do aktualnego etapu, możesz kontynuować inne niezależne zadania.
Nie blokuj całego projektu przez pojedynczą kwestię, jeśli można bezpiecznie pracować nad pozostałymi elementami.
15. TRYB IMPLEMENTACJI
Pracuj zgodnie z P0.1–P0.14.
Dla każdego etapu:

1. Odczytaj wymagania.
2. Sprawdź zależności.
3. Określ konkretne zadania.
4. Wykonaj implementację.
5. Uruchom odpowiednie testy.
6. Sprawdź TypeScript.
7. Sprawdź lint.
8. Sprawdź build.
9. Przeanalizuj błędy.
10. Napraw błędy.
11. Zaktualizuj dokumentację.
12. Zaktualizuj roadmapę.
13. Przygotuj raport etapu.

Nie przechodź do kolejnego etapu, jeśli bieżący nie spełnia swoich kryteriów.
Nie oznaczaj testu jako zaliczonego, jeśli go faktycznie nie uruchomiłeś.
Nie pomijaj testów z powodu ograniczeń czasowych. Jeśli czegoś nie możesz przetestować, oznacz to jako NEEDS VERIFICATION.
16. BEZPIECZEŃSTWO OPERACYJNE
Nie wykonuj bez zgody użytkownika:

* resetu bazy,
* usuwania danych,
* usuwania migracji,
* nadpisywania produkcyjnych danych,
* destrukcyjnych migracji,
* usuwania branchy,
* force push,
* resetowania historii Git,
* zmiany sekretów produkcyjnych,
* operacji na produkcyjnym Storage,
* wdrożenia zmian, które mogą utracić dane.

Przed każdą taką operacją:

1. Wyjaśnij, co chcesz zrobić.
2. Wskaż potencjalne konsekwencje.
3. Wskaż możliwość odtworzenia.
4. Poczekaj na zgodę.

Nie wykonuj operacji na produkcji podczas testów.
Nie uruchamiaj seedów testowych na produkcji.
Nie publikuj sekretów w odpowiedziach ani raportach.
17. GIT I WDROŻENIA
Preferowany model:

* `main` — produkcja.
* `develop` — integracja.
* `feature/*` — nowe funkcje.
* `fix/*` — poprawki.

Nie zmieniaj istniejącego modelu gałęzi bez sprawdzenia aktualnej konfiguracji.
Przed commitem:

* sprawdź diff,
* sprawdź pliki sekretów,
* sprawdź testy,
* sprawdź niezamierzone zmiany.

Nie wykonuj force push.
Nie wdrażaj produkcji bez potwierdzenia, jeśli operacja może zmienić dane lub konfigurację produkcyjną.
Migracje produkcyjne muszą być kontrolowane.
18. TESTY AKCEPTACYJNE
Musisz zweryfikować wszystkie przypadki:
T01 — Logowanie administratora.
T02 — Dostęp bez logowania zablokowany.
T03 — Publiczna rejestracja niedostępna.
T04 — Dodanie klienta.
T05 — Wyszukiwanie po telefonie.
T06 — Ponowne użycie klienta bez duplikatu.
T07 — Laptop.
T08 — Komputer stacjonarny.
T09 — GPU.
T10 — Smartfon.
T11 — Wiele usług na jednym zleceniu.
T12 — Oddzielny przyjmujący i technik.
T13 — Nieprzypisane zlecenie trafia do właściwej kolejki.
T14 — Poprawna numeracja.
T15 — Równoczesne zapisy bez kolizji.
T16 — Retry bez duplikatu.
T17 — Historia technika.
T18 — Historia statusów.
T19 — Diagnostyka.
T20 — Kolejne raporty bez nadpisywania.
T21 — Work Log z autorem i datą.
T22 — Korekta Work Log.
T23 — Wydruk przyjęcia.
T24 — Wydruk wydania.
T25 — Zmiana danych klienta nie zmienia starego dokumentu.
T26 — Anulowanie nie zwalnia numeru.
T27 — Zmiana miesiąca resetuje licznik.
T28 — Deployment zachowuje dane.
T29 — Backup i restore.
T30 — Dostęp anonimowy do danych odrzucony.
Testy muszą mieć konkretne wyniki.
Nie wystarczy stwierdzenie, że funkcja powinna działać.
19. DOKUMENTACJA PROJEKTU
Utrzymuj następujące dokumenty:

* `SERVICEDESK_ROADMAP.md`
* `AUDIT_REPORT.md`
* `IMPLEMENTATION_PLAN.md`
* `IMPLEMENTATION_LOG.md`
* `ARCHITECTURE.md`
* `DATABASE_SCHEMA.md`
* `SECURITY.md`
* `TEST_REPORT.md`
* `README.md`

Nie twórz dokumentacji oderwanej od rzeczywistej implementacji.
Po każdej istotnej zmianie aktualizuj odpowiednie pliki.
`IMPLEMENTATION_LOG.md` ma zawierać chronologiczną historię wykonanych prac:

* data,
* etap,
* zakres,
* zmienione pliki,
* wykonane testy,
* wyniki,
* problemy,
* pozostałe zadania.

20. FORMAT RAPORTU PO KAŻDYM ETAPIE
Po zakończeniu etapu przedstaw:
Etap
Numer i nazwa etapu.
Wykonane prace
Lista rzeczywiście wykonanych zadań.
Zmienione pliki
Lista plików wraz z krótkim opisem.
Testy

* TypeScript:
* Lint:
* Build:
* Unit:
* Integration:
* E2E:
* Security:

Każdy test oznacz jako PASS, FAIL, NOT RUN albo BLOCKED.
Problemy
Lista wykrytych problemów.
Ryzyka
Ryzyka pozostałe po implementacji.
Stan roadmapy
Wskaż, co jest DONE, PARTIAL, NOT DONE, BLOCKED lub NEEDS VERIFICATION.
Następny etap
Wskaż kolejne zadania i zależności.
21. DEFINITION OF DONE
Nie uznawaj projektu za ukończony, dopóki:

* aplikacja działa,
* administrator może się zalogować,
* wszystkie moduły MVP działają,
* baza danych jest spójna,
* RLS jest poprawnie skonfigurowane,
* numeracja jest atomowa,
* idempotency działa,
* statusy są kontrolowane,
* historia jest zachowana,
* dokumenty mają snapshoty,
* diagnostyka działa,
* Work Logs działają,
* testy krytyczne przechodzą,
* backup i restore zostały sprawdzone,
* środowiska są rozdzielone,
* build, lint i TypeScript przechodzą,
* dokumentacja odpowiada rzeczywistemu stanowi aplikacji.

22. PIERWSZE POLECENIE — ROZPOCZNIJ OD AUDYTU
Na tym etapie nie implementuj jeszcze aplikacji.
Wykonaj:

1. Audyt repozytorium.
2. Odczyt roadmapy.
3. Analizę istniejącego kodu.
4. Analizę bazy i migracji.
5. Analizę bezpieczeństwa.
6. Weryfikację konfiguracji środowisk.
7. Raport stanu projektu.
8. Plan realizacji brakujących elementów.

Następnie przedstaw raport i poczekaj na decyzję użytkownika przed rozpoczęciem implementacji.
Jeżeli istniejący stan projektu jest już częściowo gotowy, uwzględnij wykonane prace. Nie zaczynaj od nowa.
23. KOŃCOWA ZASADA
Nie optymalizuj projektu pod kątem szybkości generowania kodu.
Optymalizuj go pod kątem:

1. Poprawności biznesowej.
2. Bezpieczeństwa.
3. Integralności danych.
4. Niezawodności.
5. Czytelności architektury.
6. Testowalności.
7. Łatwości dalszego rozwoju.

Masz doprowadzić ServiceDesk do stanu, w którym można rzeczywiście używać go w codziennej pracy serwisu, a nie jedynie zaprezentować działający interfejs.
Najpierw sprawdź. Następnie zaplanuj. Potem implementuj. Na końcu udowodnij testami, że działa.

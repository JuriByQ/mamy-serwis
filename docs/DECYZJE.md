# Decyzje projektowe i ich uzasadnienia

Ten dokument tłumaczy, **dlaczego** aplikacja jest zbudowana tak, a nie inaczej. Opis tego, co robi, jest w [`FUNKCJE.md`](FUNKCJE.md), a pełna lista numerowanych decyzji właściciela (D1–D40) w tabeli [`IMPLEMENTATION_PLAN.md`](../IMPLEMENTATION_PLAN.md).

## Spis treści

1. [Zasady nadrzędne](#1-zasady-nadrzędne)
2. [Architektura](#2-architektura)
3. [Baza danych](#3-baza-danych)
4. [Bezpieczeństwo](#4-bezpieczeństwo)
5. [Domena: zlecenia, czas, SLA](#5-domena-zlecenia-czas-sla)
6. [Dokumenty i dane osobowe](#6-dokumenty-i-dane-osobowe)
7. [Interfejs](#7-interfejs)
8. [Testy i wdrożenie](#8-testy-i-wdrożenie)
9. [Czego świadomie nie zrobiono](#9-czego-świadomie-nie-zrobiono)
10. [Decyzje czekające na właściciela](#10-decyzje-czekające-na-właściciela)

---

## 1. Zasady nadrzędne

| Zasada                                       | Skutek w kodzie                                                                                                                                                 |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Prosto dla pracownika, rygor w bazie**     | Interfejs ma mało pól i jeden główny przycisk. Wszystkie reguły, które nie mogą zostać złamane, są sprawdzane w bazie, a interfejs je tylko odzwierciedla.      |
| **Historia nie ginie**                       | Wpisy dziennika, diagnozy, notatki, kontrole, wydania, przypisania i statusy są tylko do dopisywania. Błąd poprawia się nowym wpisem, a nie edycją starego.      |
| **Dane osobowe tylko tam, gdzie konieczne**  | Audyt i historia zmian nie przechowują wartości osobowych. Anonimizacja jest możliwa, a przy tym numery i przebieg zleceń zostają.                              |
| **Jedno źródło prawdy**                      | Jeden rejestr czasu pracy (D31), jedna oś zdarzeń zlecenia, jedna ścieżka wydania i zwrotu (D11). Brak drugiej kopii, która mogłaby się rozjechać.                |
| **Wszystko za zgodą właściciela**            | Każda zmiana w chmurze, scalenie i publikacja wymagały osobnej zgody. Plan etapów i numerowane decyzje pozwalają odtworzyć, kto i co zatwierdził.               |

## 2. Architektura

### Modularny monolit zamiast mikroserwisów

Jedna aplikacja Next.js z modułami w `src/modules/<obszar>/` (zlecenia, klienci, dziennik pracy, SLA…). Każdy moduł ma własny schemat walidacji, zapytania, akcje i komponenty. Powód: jeden programista i jeden serwis; podział na usługi dodałby sieć, wdrożenia i spójność rozproszoną bez żadnej korzyści. Granice modułów zostają jednak wyraźne, żeby w razie potrzeby dało się coś wydzielić.

### Next.js App Router i komponenty serwerowe

Strony czytają dane po stronie serwera (z kontekstem sesji użytkownika), a do przeglądarki trafia gotowy HTML. Interaktywność (stoper, formularze, okna) jest w małych komponentach klienckich. Zalety: mniej kodu w przeglądarce, brak osobnego API do utrzymania, a dane nigdy nie przechodzą przez warstwę, która mogłaby pominąć uprawnienia.

### `proxy.ts` zamiast osobnych sprawdzeń na stronach

Next.js 16 zastąpił dawne middleware plikiem `proxy.ts`. Pyta on serwer Auth (`getUser`), czy sesja jest ważna, i przekierowuje niezalogowanych. To tylko wygoda: **właściwa ochrona danych jest w bazie** (RLS), a nie w przekierowaniach.

### Akcje serwerowe i funkcje bazy

Zapis idzie przez akcje serwerowe, które walidują dane (Zod 4) i wywołują **funkcje bazy** (`create_service_order`, `change_order_status`, `start_timer`…). Dzięki temu operacje wielotabelowe są jedną transakcją, a interfejs i testy używają tej samej ścieżki.

### Tolerancyjne odczyty

Zapytania do nowych tabel i widoków zwracają pusty wynik, gdy migracji jeszcze nie ma w danej bazie. Dzięki temu kod mógł być wdrażany stopniowo, a lokalna, testowa i chmurowa baza nie musiały zmieniać się w tej samej sekundzie. Zapisy nie są tolerancyjne: tam brak migracji ma być głośnym błędem.

### Brak zakładek, jedna oś zdarzeń (decyzja UX)

Zatwierdzony wariant „A” przebudowy ekranów: cztery pozycje menu i jeden ekran zlecenia bez zakładek. Powód: pracownik w trakcie pracy nie powinien szukać, w której zakładce coś jest. Oś „Przebieg” z filtrami zastąpiła osobne ekrany dziennika, diagnoz i historii.

## 3. Baza danych

### Logika w bazie, nie w aplikacji

Przejścia statusów, numeracja, idempotencja zapisu, jeden pomiar na technika, pauzy SLA i anonimizacja są w funkcjach i wyzwalaczach PostgreSQL. Powody:

1. **Współbieżność.** Dwie karty, dwóch techników i ponowienia sieci nie mogą złamać reguł; unikalne indeksy i transakcje rozstrzygają to deterministycznie.
2. **Testowalność.** pgTAP sprawdza reguły bezpośrednio, bez przeglądarki.
3. **Jedno miejsce.** Aplikacja, skrypty i przyszłe narzędzia nie obejdą reguł.

### Tabele tylko do dopisywania

Wyzwalacze blokują `UPDATE` i `DELETE` na dzienniku, raportach, notatkach, kontrolach, wydaniach, historii statusów i przypisań. „Wycofanie” notatki czy komunikatu to osobna kolumna ustawiana raz. Powód: dziennik trafia na papier dla klienta i do rozstrzygania sporów, więc musi być wiarygodny.

### Usuwanie logiczne

Zlecenie ma `deleted_at`, `deleted_by` i powód. Pozostaje w bazie z numerem, a RLS i widoki wykluczają je z list, dokumentów i statystyk. Powód: ciągłość numeracji, ślad audytowy i możliwość przywrócenia po pomyłce (D38).

### Numeracja miesięczna w czasie warszawskim

Numer zlecenia to licznik w miesiącu liczonym w strefie `Europe/Warsaw`. Licznik jest w bazie (blokada wiersza), więc dwa jednoczesne przyjęcia nie dostaną tego samego numeru. Strefa warszawska, bo „miesiąc” dla serwisu to miesiąc lokalny, a nie UTC.

### Idempotencja przyjęcia i notatek

Formularz wysyła klucz idempotencji; ponowienie zwraca istniejące zlecenie lub punkt. Powód: telefon w serwisie traci zasięg, a podwójne kliknięcie jest ludzkie.

### Migracje tylko do przodu

25 migracji w `supabase/migrations/`, w kolejności znaczników czasu. Nie edytujemy już zastosowanych migracji, tylko dodajemy nowe. Przed pierwszą migracją rozszerzenia w chmurze wymagana była zweryfikowana kopia z odtworzeniem (D39), co ostatecznie zrobiono (T28 i T29).

### Kopie i test odtworzenia

Plan Free nie daje własnych kopii (D16), więc skrypty `cloud-backup.sh` i `db-restore-check.sh` robią zrzut i **sprawdzają jego odtworzenie** na pustej bazie. Kopia, której nikt nie odtworzył, nie jest kopią. Skrypt ignoruje różnice, które nie są błędem (atrybut `pg_attver`, nowsze kolumny `auth`).

## 4. Bezpieczeństwo

Szczegóły i lista kontrolna są w [`SECURITY.md`](../SECURITY.md). Najważniejsze uzasadnienia:

- **Rola tylko z `app_metadata`.** Użytkownik może zmienić `user_metadata`, ale nie `app_metadata`; dlatego tylko tam leży `admin`/`employee`. Konto bez roli jest nikim (D33).
- **RLS na każdej tabeli, bez uprawnień dla `anon`.** Pilnuje tego strażnik strukturalny `supabase/tests/structure-security.test.sql`: jeśli ktoś doda tabelę bez RLS albo nada dostęp `anon`, test pada.
- **Funkcje `security definer` z pustym `search_path`.** Zapobiega przechwyceniu funkcji przez obiekt o tej samej nazwie w innym schemacie. Strażnik sprawdza to dla wszystkich.
- **Widoki `security_invoker`.** Widok działa z uprawnieniami wywołującego, więc nie omija RLS. Dotyczy też funkcji statystyk.
- **Schemat `private`.** Funkcje pomocnicze (`is_staff`, `is_admin`, `require_performer`, `write_audit`) nie są dostępne dla klienta API.
- **Wykonawca wpisu (D34).** Pracownik może zapisywać tylko jako on sam; admin może wskazać kogoś innego. Zapobiega „przepisywaniu” pracy na kolegę.
- **Brak sekretów w kodzie.** Aplikacja używa publicznego klucza publikowalnego; hasło bazy znają tylko właściciel i skrypty uruchamiane w jego terminalu.
- **Audyt bez danych osobowych (D35).** Wartości zapisujemy tylko dla pól nieosobowych; zmiany danych klienta pokazują nazwy pól.

## 5. Domena: zlecenia, czas, SLA

### Jedenaście statusów i jawna tabela przejść (D12)

Tabela przejść jest wąska i jawna. Szersza (każdy do każdego) ułatwiłaby pomyłki, a węższa wymuszałaby obejścia (np. wejście w czekanie na części i powrót do pracy). Anulowanie jest dozwolone z każdego statusu przed „Gotowe do odbioru”, bo klient może się rozmyślić w każdej chwili. Ta sama tabela jest w interfejsie i w bazie; baza jest decydująca.

### „Oczekuje na decyzję klienta” (D2)

To dowolna decyzja klienta (koszt, sposób naprawy, dane), z obowiązkową notatką. Jedno pojęcie zamiast kilku statusów utrzymuje listę statusów krótką i pozwala SLA na jednoznaczną pauzę.

### Kontrola jakości z czterema zaznaczeniami (D6)

Krótka lista kontrolna, której nie da się „przeklikać” jednym polem. Niezaliczona kontrola cofa do pracy, więc nie powstaje martwy punkt.

### Wydanie i zwrot w jednej tabeli (D11)

Zlecenie anulowane lub nieopłacalne też kończy się oddaniem sprzętu. Osobna tabela dublowałaby dokument, widoki i testy. Status zostaje (anulowane to anulowane), a zwrot jest zdarzeniem.

### Technik opcjonalny przy przyjęciu (D5)

Przyjmujący często nie wie, kto się tym zajmie. Wymuszenie wyboru kończyłoby się losowym technikiem; „Bez technika” jest za to widoczne w licznikach na „Dziś”.

### Jeden pomiar na technika (D30)

Człowiek robi jedną rzecz naraz; dwa równoległe stopery tej samej osoby zawyżałyby czas. Wstrzymany pomiar nie blokuje, bo technik może przerwać pracę i zająć się czymś pilnym. Start przy trwającym gdzie indziej jest odrzucany ze wskazaniem zlecenia, żeby od razu było wiadomo, co zakończyć. Unikalne indeksy w bazie (jeden trwający odcinek na pracownika i jeden na sesję) rozstrzygają wyścigi.

### Jeden rejestr czasu i uzasadnienie ręcznego czasu (D31)

Czas pracy to wpisy dziennika; stoper je tworzy, a ręczny czas jest oznaczony źródłem i wymaga uzasadnienia. Dzięki temu nie ma drugiej tabeli „czasów”, a statystyki i wydruk czytają to samo. Dawne minuty (sprzed E6) zostają jako ręczne.

### SLA liczone w bazie, z pauzami zapisywanymi wyzwalaczem (D28, D29)

- **24/7**, bo serwis ustala limity w godzinach, a nie w godzinach roboczych; prostsze i przewidywalne.
- **Pauza tylko przy oczekiwaniu na klienta lub części.** To czas, na który serwis nie ma wpływu. Diagnoza i naprawa nie pauzują.
- **Wyzwalacz na `order_status_history`, nie na `service_orders.status`.** Historia ma dokładny znacznik czasu zmiany i autora; pauza zaczyna się dokładnie wtedy, gdy wpis statusu powstał, i nie da się jej zafałszować z interfejsu.
- **Osobna tabela pauz (D29)** zamiast kolejnej historii statusów: jedna prawda o statusach, pochodna o pauzach.
- **Limity nieustalone domyślnie.** Zamiast zgadywać liczby, zlecenie bez limitu nie ma „przekroczenia”. Admin ustawia wartości, gdy właściciel je zdecyduje.

### Trzy czasy osobno

Kalendarzowy, pracy i SLA odpowiadają na różne pytania (jak długo trwa sprawa, ile pracy włożono, czy dotrzymano limitu). Zlanie ich w jedną liczbę dawałoby błędne wnioski, więc w interfejsie i statystykach pozostają rozdzielone.

### Statystyki jako funkcje tylko do odczytu (E8)

`stats_orders` i `stats_technicians` to funkcje `security invoker` bez nowych tabel. Agregaty liczą się na bieżąco z danych, więc nie mogą się rozjechać z rzeczywistością, a RLS działa tak samo jak wszędzie. Widzi je pracownik (decyzja właściciela), bo to narzędzie pracy zespołu, a nie wyłącznie raport kierownika.

## 6. Dokumenty i dane osobowe

### Zapisana kopia danych w dokumencie (snapshot)

Dokument (przyjęcie, wydanie) to zapisana w bazie kopia danych z chwili wystawienia, a nie widok na żywo. Późniejsza zmiana adresu klienta czy nazwy usługi nie zmienia podpisanego papieru. Zmiana danych tworzy nową wersję, stare zostają.

### Wydruk HTML zamiast PDF (D9)

Serwis drukuje i podpisuje na papierze. HTML jest tworzony z zapisanej kopii i drukowany przeglądarką; brak archiwum PDF oznacza brak drugiego, rozjeżdżającego się artefaktu. Gdyby kiedyś potrzebne było archiwum, snapshot wystarczy do wygenerowania PDF.

### Dokument klienta jest osobnym obiektem z jawną listą pól (D41)

Kopia dokumentu nie jest już zrzutem wierszy z bazy. Wcześniej `device` był całym wierszem urządzenia (z `notes`), a uwagi przy kontroli jakości i wydaniu trafiały na wydruk automatycznie. Obowiązuje zasada **wewnętrzne domyślnie, publiczne po świadomym wyborze**:

1. **Jawna lista pól w bazie** (`private.document_snapshot`): nowe pole w tabeli nie trafi do dokumentu samo.
2. **Uwagi wewnętrzne** (`devices.notes`, `quality_checks.notes`, `order_releases.notes`) i autor kontroli nie są kopiowane. Tekst dla klienta powstaje jako komunikat dla klienta (szkic, publikacja) i trafia na wydruk po zaznaczeniu, bez drugiego systemu komunikatów.
3. **Strażnik zapisu** (wyzwalacz na `INSERT` w `documents`): nowa kopia z nieznanym kluczem jest odrzucana, więc błąd w funkcji nie wyniesie danych na papier. Wyzwalacz tylko na `INSERT`, żeby anonimizacja starszych dokumentów nadal działała.
4. **Rzutowanie przy odczycie** (`publicSnapshot`): starsze dokumenty zachowały w zapisanej kopii uwagi z dawnego formatu, a ekran i wydruk ich nie dostają. Niezmiennych dokumentów nie przepisujemy; ich zawartość w bazie widzi tylko personel.
5. **Wybór przy wydaniu**: tylko opublikowane i niewycofane komunikaty, ustalenia i rekomendacje z diagnozy oraz zaznaczone kroki dziennika i punkty notatek; identyfikatory z cudzych zleceń lub nieaktualne baza odrzuca (`SD002`).

Skutek uboczny: ponowny wydruk dokumentu sprzed poprawki nie pokazuje już uwag wewnętrznych ani autora kontroli.

### Wybór treści na wydruk (D24)

Dziennik zawiera notatki wewnętrzne, a klient dostaje papier. Dlatego domyślnie nic nie jest zaznaczone: pracownik świadomie wybiera, co pokazać.

### Komunikaty dla klienta w osobnej sekcji (D36, D37)

Bez portalu klienta, ale z zapisem, co zostało powiedziane lub obiecane. Tekst dla klienta (komunikat, powód zwrotu) jest **osobnym polem**, a nie wewnętrzną notatką, żeby wewnętrzne uwagi nigdy nie trafiły na papier przez pomyłkę.

### Anonimizacja zamiast kasowania (D17)

RODO wymaga możliwości usunięcia danych osobowych, a serwis potrzebuje historii zleceń i numerów. Anonimizacja zamienia dane osobowe na „Klient zanonimizowany”, zostawiając przebieg. Jest nieodwracalna, tylko dla admina, z powodem i bez otwartych zleceń. Okres przechowywania pozostaje decyzją właściciela.

## 7. Interfejs

- **Język polski**, bo użytkownikami są polscy pracownicy; komunikaty błędów są w prostym języku, bez kodów.
- **Tailwind 4 i komponenty shadcn na Base UI.** Gotowe, dostępne komponenty (okna, listy, pola) i pełna kontrola nad wyglądem bez ciężkiej biblioteki stylów.
- **Układ mobilny jest sprawdzany testem** (375 px): główny przycisk zlecenia ma być na pierwszym ekranie, bo serwis pracuje też telefonem.
- **Czytelność wydruku A4** także przy bardzo długich opisach: tekst zawija się i przechodzi na kolejne strony.
- **Logo.** Wariant C w aplikacji, „Miedź” na logowaniu (notatka właściciela; do wykonania po przebudowie ekranów).

## 8. Testy i wdrożenie

- **Cztery poziomy testów**: pgTAP (reguły w bazie), Vitest jednostkowe (czysta logika), integracyjne (API przez RLS i funkcje) i Playwright E2E (prawdziwe ekrany). Najwięcej reguł testujemy tam, gdzie żyją (w bazie).
- **E2E na zbudowanej aplikacji (port 3100).** Test na serwerze developerskim bywa niestabilny i inny niż produkcja.
- **Strażnik strukturalny bezpieczeństwa (E9).** Zamiast pamiętać o RLS przy każdej tabeli, test pada, gdy ktoś o tym zapomni.
- **Lokalna baza na osobnych portach (55321–55322)**, żeby nie kolidować z innymi projektami na tej samej maszynie.
- **CI w GitHub Actions** uruchamia lint, typy, testy jednostkowe, budowę oraz bazę i testy bazy; wymóg zielonego CI przed scaleniem.
- **Dwa środowiska**: Development (chmura Supabase i Vercel, na której odbywa się odbiór) i później osobny projekt produkcyjny. Każdy krok produkcji za osobną zgodą (D40).
- **Vercel Hobby i Supabase Free (D16)**, bo użytek jest na razie prywatny i mały. Konsekwencje: własne kopie bazy i ryzyko wstrzymania projektu po okresie bezczynności.
- **Repozytorium publiczne (D18).** Zawiera tylko kod i dokumentację; sekretów w nim nie ma, a dane osobowe nie trafiają do repozytorium (kopie bazy leżą poza nim).

## 9. Czego świadomie nie zrobiono

| Pomysł                                | Powód rezygnacji                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Portal klienta                        | Serwis komunikuje się telefonem i papierem; zapis komunikatów daje ślad bez budowy portalu (D36).          |
| Archiwum PDF                          | Drugi artefakt, który mógłby się rozjechać z danymi; wystarczy wydruk ze snapshotu (D9).                   |
| PIN-y i konta współdzielone           | Zastąpione prawdziwymi kontami z rolami (D33, D10).                                                        |
| Kilka stoperów jednego technika       | Zawyżałyby czas pracy (D30).                                                                               |
| Godziny robocze w SLA                 | Dodają kalendarze i święta; 24/7 jest prostsze i przewidywalne (D28).                                       |
| Stare wartości zmian danych klienta   | Historia byłaby kopią danych osobowych niemożliwą do wyczyszczenia (D35).                                  |
| Kasowanie zleceń                      | Niszczyłoby numerację i audyt; wystarczy usunięcie logiczne (D38).                                         |
| Powiadomienia (e-mail, SMS)           | Poza zakresem; do rozważenia po odbiorze.                                                                  |
| Łączenie klientów po numerze telefonu | Telefon bywa wspólny w rodzinie; aplikacja podpowiada, ale niczego nie scala (D20).                        |

## 10. Decyzje czekające na właściciela

| Decyzja                                      | Dlaczego blokuje                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **D8**: treść warunków przyjęcia             | Dokument przyjęcia ma ją zawierać z wersją; najlepiej po konsultacji prawnej.                      |
| **D17**: okres przechowywania danych         | Mechanizm anonimizacji jest gotowy, ale bez okresu nie wiadomo, kiedy go stosować.                 |
| Wartości limitów SLA                         | Do tego czasu znacznik „przekroczone” nie występuje.                                               |
| Przejście po produkcji, makieta, wydruk A4   | Odbiór wymaga oceny przez człowieka.                                                               |

Produkcja z prawdziwymi klientami dopiero po D8 i D17.

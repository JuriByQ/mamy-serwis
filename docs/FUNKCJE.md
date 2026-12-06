# Funkcje aplikacji

Opis tego, co aplikacja robi, jakimi regułami i dlaczego tak. Każda sekcja wskazuje moduł w `src/modules/` i miejsce w bazie. Kody decyzji (D1–D40) odsyłają do tabeli w [`IMPLEMENTATION_PLAN.md`](../IMPLEMENTATION_PLAN.md), a uzasadnienia ogólne są w [`DECYZJE.md`](DECYZJE.md).

## Spis treści

1. [Logowanie, rejestracja i role](#1-logowanie-rejestracja-i-role)
2. [Dziś](#2-dziś)
3. [Lista zleceń i wyszukiwanie](#3-lista-zleceń-i-wyszukiwanie)
4. [Klienci](#4-klienci)
5. [Przyjęcie zlecenia](#5-przyjęcie-zlecenia)
6. [Ekran zlecenia](#6-ekran-zlecenia)
7. [Statusy i technicy](#7-statusy-i-technicy)
8. [Diagnostyka](#8-diagnostyka)
9. [Dziennik pracy](#9-dziennik-pracy)
10. [Stoper, sesje i uzasadnienie czasu](#10-stoper-sesje-i-uzasadnienie-czasu)
11. [Notatki punktowe](#11-notatki-punktowe)
12. [Szablony tekstów](#12-szablony-tekstów)
13. [SLA i trzy czasy](#13-sla-i-trzy-czasy)
14. [Kontrola jakości, wydanie i zwrot](#14-kontrola-jakości-wydanie-i-zwrot)
15. [Dokumenty i wydruk](#15-dokumenty-i-wydruk)
16. [Komunikaty dla klienta](#16-komunikaty-dla-klienta)
17. [Przebieg (oś czasu) i podsumowanie](#17-przebieg-oś-czasu-i-podsumowanie)
18. [Usuwanie i przywracanie zleceń](#18-usuwanie-i-przywracanie-zleceń)
19. [Anonimizacja klienta (RODO)](#19-anonimizacja-klienta-rodo)
20. [Statystyki](#20-statystyki)
21. [Ustawienia](#21-ustawienia)
22. [Audyt i historia zmian](#22-audyt-i-historia-zmian)

---

## 1. Logowanie, rejestracja i role

**Moduły:** `src/modules/auth/`, `src/lib/auth/`, `src/proxy.ts`, `src/app/logowanie/`, `src/app/rejestracja/`.

- **Logowanie** e-mailem i hasłem (min. 12 znaków) przez Supabase Auth. Akcja logowania od razu wylogowuje konto bez roli.
- **Rejestracja** (`/rejestracja`) przyjmuje tylko adres i hasło. E-mail trzeba potwierdzić. Zarejestrowane konto **niczego nie widzi**, dopóki administrator nie nada mu roli `employee` w Ustawieniach (funkcja `assign_employee_account`, tylko dla kont z potwierdzonym adresem).
- **Role:** `admin` i `employee`, czytane wyłącznie z `app_metadata.role`.
- **`proxy.ts`** przy każdym żądaniu pyta serwer Auth (`getUser`), czy sesja jest ważna, i odsyła niezalogowanych na `/logowanie`. Otwarte są tylko logowanie i rejestracja.

**Dlaczego:** rejestracja jest publiczna, bo właściciel wolał prosty start (konto samo, rola od admina) niż zaproszenia. Bezpieczeństwo nie zależy od ukrycia formularza: konto bez roli nie przechodzi przez RLS, a rola leży w polu, którego użytkownik nie może zmienić (`user_metadata` może).

## 2. Dziś

**Moduł:** `src/app/(app)/page.tsx`.

Strona startowa pokazuje cztery liczniki prowadzące do list: **Po terminie**, **Bez technika**, **Do odbioru**, **Otwarte**. Pod nimi listy **Wymaga reakcji** i **W toku** (po 10 pozycji z odnośnikiem „Pokaż wszystkie”), a na dole liczby przyjęte **dzisiaj** i **w miesiącu** oraz odnośnik do **Statystyk**.

**Dlaczego:** pracownik rano chce wiedzieć, co się pali, a nie przeglądać wszystkie zlecenia. Liczniki to te same widoki co na liście zleceń, więc liczba i lista nigdy się nie rozjeżdżają.

## 3. Lista zleceń i wyszukiwanie

**Moduły:** `src/modules/orders/` (`list.ts`, `filters.ts`, `views.ts`, `order-list.tsx`, `filter-bar.tsx`, `technician-board.tsx`, `activity.tsx`, `search.ts`), `src/components/global-search.tsx`.

- **Widoki** zapisane w adresie (`?widok=`): Przyjęte dzisiaj, Przyjęte w miesiącu, Otwarte, Bez technika, Po terminie, Diagnostyka, Do odbioru, Do zwrotu, Wszystkie, Wymaga reakcji, W toku.
- **Tryby** (`?tryb=`): **Lista**, **Według techników** (kolumna na technika) i **Aktywność** (co się ostatnio działo).
- **Filtry:** technik (także „brak”), typ urządzenia, status, priorytet.
- **Wyszukiwarka** (Ctrl lub Cmd+K) szuka po numerze zlecenia, nazwie klienta, telefonie i numerze seryjnym. Telefon znajduje `+48 600-100-200` i `600100200` jako ten sam numer.
- **Przeterminowane** to zlecenie z terminem w przeszłości i statusem innym niż gotowe, wydane, anulowane lub nieopłacalne (D13).
- Powrót ze zlecenia wraca do tej samej listy, z której je otwarto.

**Dlaczego:** widoki w adresie dają zakładki i linki do udostępnienia bez stanu w pamięci; cztery pozycje menu (Dziś, Zlecenia, Klienci, Ustawienia) zastąpiły dawne osobne ekrany kolejek, diagnostyki i dokumentów, a stare adresy przekierowuje `next.config.ts`. Tablica techników bierze osobne zapytanie na technika, żeby cudze albo nieprzypisane zlecenia nie wypchnęły niczego z kolumny.

## 4. Klienci

**Moduły:** `src/modules/customers/`, `src/app/(app)/klienci/`.

- Klient wymaga **jednej z danych**: imię, nazwisko, telefon lub e-mail (D20), bo przy przyjęciu przez telefon bywa tylko numer.
- **Telefon jest normalizowany** (same cyfry, bez polskiego kierunkowego, 3–15 cyfr) i **nieunikalny**: rodzina może dzielić numer. Przy zapisie nowego klienta ze znanym numerem aplikacja pokazuje podpowiedź, ale niczego nie łączy.
- **Karta klienta:** dane, lista zleceń, **historia zmian** pól (nazwy zmienionych kolumn, bez wartości), przycisk anonimizacji dla admina.
- Nazwa na listach: imię i nazwisko, a gdy ich brak, e-mail albo telefon.

**Dlaczego:** wymuszone łączenie klientów po numerze psułoby dane w rodzinach i firmach; lepiej ostrzec, niż zgadywać. Historia nie trzyma wartości osobowych, żeby audyt sam nie stał się kopią danych, której nie da się wyczyścić.

## 5. Przyjęcie zlecenia

**Moduły:** `src/modules/intake/`, `src/modules/devices/`, `src/modules/services/`, `src/app/(app)/zlecenia/nowe/`.

Cztery kroki w jednym formularzu: **Klient → Urządzenie → Usterka i usługi → Podsumowanie**.

- **Klient:** wyszukiwanie w trakcie pisania (odpowiedź spóźniona nie nadpisze nowszej) albo nowy klient.
- **Urządzenie:** typ (laptop, komputer stacjonarny, karta graficzna, smartfon) przełącza pola. Uszkodzenia, akcesoria i polityka danych (zachować, można wymazać, nie dotyczy; wybór obowiązkowy, D1) to przełączniki. Rzadsze pola są pod „Więcej”. Blokadę dostępu i dane dostępowe pytamy tylko przy typach, gdzie to ma sens.
- **Usterka i usługi:** opis, usługi z katalogu, priorytet i termin (opcjonalny), przy składaniu komputera **lista części** z cenami i sumą (D19). Technik jest opcjonalny (D5).
- **Zapis:** funkcja `create_service_order` w bazie dostaje klucz idempotencji z formularza. Podwójne kliknięcie albo ponowienie po utracie sieci zwraca to samo zlecenie i ten sam numer.
- **Numeracja:** licznik miesięczny liczony w czasie warszawskim, więc zlecenie przyjęte 1. dnia miesiąca o 00:30 dostaje numer nowego miesiąca, choć w UTC trwa jeszcze poprzedni.
- „Wstecz” przeglądarki cofa o krok, a błąd walidacji przenosi na pierwszy krok z błędem i zaznacza pola.

**Dlaczego:** długi jednostronicowy formularz męczył; kroki dzielą go bez utraty danych, bo to jeden formularz, a panele są tylko ukrywane. Numer i zapis w bazie, a nie w aplikacji, żeby dwa jednoczesne przyjęcia nie dostały tego samego numeru.

## 6. Ekran zlecenia

**Moduły:** `src/modules/orders/` (`order-header.tsx`, `step-bar.tsx`, `order-actions.tsx`, `entry-panel.tsx`, `order-side.tsx`, `order-summary.tsx`, `feed-view.tsx`), `src/app/(app)/zlecenia/[id]/page.tsx`.

Układ bez zakładek, od góry:

1. **Nagłówek** z numerem, urządzeniem, klientem, statusem, priorytetem, znacznikiem „Przeterminowane” i znacznikiem SLA.
2. **Pasek etapów:** Przyjęte, Diagnoza, Naprawa, Kontrola, Odbiór.
3. **Zgłoszona usterka** z jednym głównym przyciskiem (następny sensowny krok) i resztą działań pod „•••”. Na telefonie to dolny pasek z „+ Wpis”, „Stoper” i „Więcej działań”.
4. **Podsumowanie realizacji** (patrz sekcja 17).
5. **Formularz wpisu** (diagnoza, praca, kontrola, wydanie) pokazywany tam, gdzie pasuje do etapu.
6. **Przebieg** z filtrami.
7. **Kolumna boczna:** stoper, notatki, zwijane sekcje (dane zlecenia, technik, termin i priorytet, części, Czasy, Dla klienta, dokumenty).

**Dlaczego:** pierwotne zakładki zmuszały do skakania; teraz jedna oś i jeden główny przycisk prowadzą przez proces, a na telefonie najważniejsza akcja zostaje na pierwszym ekranie (pilnuje tego test układu na 375 px).

## 7. Statusy i technicy

**Moduły:** `src/modules/orders/` (`status.ts`, `actions.ts`, `status-dialog.tsx`, `order-forms.tsx`), baza: `change_order_status`, `assign_technician`.

- **Jedenaście statusów:** Przyjęte, Oczekuje na diagnostykę, W diagnostyce, Oczekuje na decyzję klienta, Oczekuje na części, W realizacji, Kontrola jakości, Gotowe do odbioru, Wydane klientowi, Anulowane, Naprawa nieopłacalna.
- **Dozwolone przejścia** są w `NEXT` (interfejs) i identycznie pilnowane w bazie (D12). Anulować można z każdego statusu przed „Gotowe do odbioru”.
- **Notatka** jest obowiązkowa tam, gdzie decyduje klient albo powód jest istotny (np. „Oczekuje na decyzję klienta”, anulowanie).
- **Dwie karty:** jeśli ktoś zmienił status w innej karcie, druga dostaje czytelny błąd i niczego nie nadpisuje (zmiana wymaga zgodności z poprzednim statusem).
- **Technik:** przypisanie to wpis z datą; ponowne wskazanie tego samego aktywnego technika nic nie zmienia, powrót po zdjęciu to nowy wpis (D4). Nieaktywni pracownicy nie są wybieralni w nowych wpisach, ale zostają w historii (D3).

**Dlaczego:** reguły w bazie, bo interfejs może być nieaktualny (druga karta, stara strona). Interfejs tylko podpowiada, co jest dozwolone.

## 8. Diagnostyka

**Moduł:** `src/modules/diagnostics/`.

Raport ma obowiązkowo **technika i wynik** (D21); reszta (ustalenia, rekomendacje, opisy) jest opcjonalna. Można go dodać w każdym otwartym statusie (D22). Raport jest niezmienny, a poprawka to nowy raport wskazujący poprzedni. Wynik „Nie stwierdzono usterki” pozwala przejść z diagnostyki prosto do kontroli jakości.

**Dlaczego:** wymaganie samych dwóch pól zdejmuje opór przed zapisem; niezmienność daje wiarygodną historię diagnozy.

## 9. Dziennik pracy

**Moduł:** `src/modules/work-logs/` (`log-form.tsx`, `actions.ts`, `activities.ts`).

Wpis zawiera pracownika, **czynność** (Diagnostyka, Naprawa, Wymiana podzespołu, Testowanie, Instalacja systemu, Konfiguracja, Odzyskiwanie danych, Inne), opis i opcjonalny czas. Wpisy są tylko do dopisywania; **korekta** to nowy wpis wskazujący poprawiany (D23), a w sumach liczy się tylko najnowsza wersja (`currentLogs`). Czas wpisany ręcznie albo zmieniony w korekcie wymaga **uzasadnienia** (D31), a wpis zapamiętuje źródło czasu (stoper albo ręcznie).

**Dlaczego:** dziennik trafia częściowo na wydruk dla klienta, więc nie wolno go po cichu przepisywać. Uzasadnienie przy ręcznym czasie odróżnia czas zmierzony od „na oko”.

## 10. Stoper, sesje i uzasadnienie czasu

**Moduły:** `src/modules/work-logs/` (`stopwatch.tsx`, `timer.ts`, `timer-actions.ts`, `sessions.ts`), baza: `start_timer`, `pause_timer`, `finish_timer`, `discard_timer`, tabele `work_timers` i `work_timer_segments`.

- **Sesja** to czynność jednego technika w zleceniu. Każde „Start” lub „Wznów” otwiera **odcinek**, a „Pauza” go zamyka. Czas sesji to suma odcinków (jeden rejestr).
- **Jeden trwający pomiar na technika we wszystkich zleceniach** (D30). Start przy trwającym pomiarze w innym zleceniu jest odrzucany komunikatem z numerem tamtego zlecenia (`SD007`), także przy jednoczesnych próbach (unikalny indeks w bazie).
- **Kilku techników** może mierzyć to samo zlecenie równolegle; każdy ma własny wiersz („Czynność, Imię”), cudze wiersze są tylko do podglądu.
- **Zakończenie kroku** zapisuje wpis dziennika. Jeśli technik zmieni zmierzone minuty (np. po zapomnianej pauzie), musi podać **uzasadnienie zmiany czasu**.
- **Odrzucenie** pomiaru zamyka go bez wpisu.
- Zlecenia z trwającym lub wstrzymanym pomiarem nie można zamknąć, dopóki pomiar nie zostanie zakończony lub odrzucony.
- Licznik rośnie w przeglądarce, ale **prawdę trzyma baza**; po odświeżeniu strony czas jest ten sam.

**Dlaczego:** dwa równoległe pomiary tej samej osoby zawyżałyby czas pracy. Odcinki zamiast jednego znacznika dają historię „kto, kiedy, ile”, a sumowanie czasów techników daje uczciwy nakład (dwóch techników po 30 minut to 60 minut pracy).

## 11. Notatki punktowe

**Moduł:** `src/modules/notes/`, baza: `add_note_point`, `withdraw_note_point`.

Pod stoperem jest pole notatek przy czynności: każdy punkt (do 300 znaków) to osobny, niezmienny wpis; można go tylko **wycofać** (jednorazowo, z audytem). Zakończenie kroku podsuwa punkty jako edytowalną notatkę wpisu dziennika. Wybrane punkty można wskazać do **wydruku wydania**. Punkty są wewnętrzne.

**Dlaczego:** technik notuje w trakcie pracy krótkimi punktami, a nie wypełnia formularza. Brak edycji i kasowania zachowuje wiarygodność, a dopisywanie z kluczem idempotencji chroni przed dubletem po błędzie sieci (tekst zostaje w polu, ponowienie daje jeden punkt).

## 12. Szablony tekstów

**Moduł:** `src/modules/templates/`.

Szablony to gotowe teksty w kategoriach (Czynności serwisowe, Diagnostyka, Komunikaty dla klienta, Notatki wewnętrzne, Zalecenia), wstawiane **kopią** do pól tekstowych przez „Wstaw szablon”. Szablony tworzą, edytują i wyłączają pracownicy i admin, a kategorie zmienia tylko admin (D32). Szablon ma widoczność: wewnętrzny albo dla klienta; kategoria „Komunikaty dla klienta” wymusza widoczność publiczną. Wstawienie niczego nie publikuje ani nie pokazuje klientowi tekstów wewnętrznych.

**Dlaczego:** powtarzalne zdania („wymieniono pastę termoprzewodzącą…”) oszczędzają czas, a wstawianie kopii oznacza, że późniejsza zmiana szablonu nie zmienia starych zleceń.

## 13. SLA i trzy czasy

**Moduły:** `src/modules/sla/`, baza: `order_sla_pauses`, `sla_limits`, widok `order_times`, funkcja `set_sla_limit`.

- **Zegar SLA** (D28): 24 godziny na dobę; start od przyjęcia; **pauza** tylko w statusach „Oczekuje na decyzję klienta” i „Oczekuje na części”; koniec przy pierwszym „Gotowe do odbioru”, anulowaniu albo uznaniu naprawy za nieopłacalną.
- **Pauzy** zapisuje w bazie wyzwalacz na historii statusów, więc czas pauzy jest dokładnie czasem wpisu statusu, a interfejs nie może ich zafałszować (D29).
- **Trzy czasy osobno** (sekcja „Czasy”): **kalendarzowy** (od przyjęcia do zamknięcia albo do teraz), **pracy** (suma dziennika i trwających pomiarów) i **SLA** (od przyjęcia do końca SLA, bez pauz). Pauza nie jest pracą, a praca nie jest czasem SLA.
- **Limity** w godzinach (1–8760) dla priorytetów Normalny, Wysoki i Pilny ustawia admin w Ustawieniach; pracownik je widzi. Dopóki limit nie jest ustalony, zlecenie nie ma „przekroczenia”, zamiast zgadywać.
- **Znacznik** w nagłówku: czas SLA, „wstrzymane: powód” albo „przekroczone”.

**Dlaczego:** mieszanie tych trzech czasów prowadzi do błędnych wniosków (długie czekanie na klienta nie jest winą serwisu, a długa praca nie musi oznaczać przekroczenia). Trigger na historii statusów zamiast na samym statusie daje dokładne znaczniki czasu.

## 14. Kontrola jakości, wydanie i zwrot

**Moduł:** `src/modules/documents/` (`release-forms.tsx`, `actions.ts`, `schema.ts`), baza: `record_quality_check`, `release_order`.

- **Kontrola** wymaga czterech zaznaczeń (D6): usterka sprawdzona, urządzenie przetestowane, akcesoria kompletne, polityka danych dotrzymana. Uwagi są opcjonalne. Zaliczona prowadzi do „Gotowe do odbioru”, **niezaliczona cofa do „W realizacji”**. Wpisów nie można zmienić.
- **Wydanie** (D7) zapisuje wydającego (pracownik jako on sam, admin dowolnego), datę, odbierającego (domyślnie klient), zwrócone akcesoria i uwagi. Podpis jest na papierze. Wydanie ustawia „Wydane klientowi”.
- **Zwrot** (D11) dotyczy zleceń anulowanych i nieopłacalnych: status zostaje, a zwrot sprzętu idzie do tej samej tabeli `order_releases` z dokumentem. Powód zwrotu to **osobny tekst czytelny dla klienta** (D37), a nie wewnętrzna notatka statusu.

**Dlaczego:** ta sama ścieżka dla wydania i zwrotu daje jeden dokument i jedną historię; powód dla klienta oddzielono, żeby wewnętrzne notatki nie trafiały na papier.

## 15. Dokumenty i wydruk

**Moduły:** `src/modules/documents/`, `src/app/(app)/dokumenty/[id]/`.

- Dwa dokumenty: **Potwierdzenie przyjęcia** i **Potwierdzenie wydania**, wystawiane z wersjami (zmiana danych daje kolejną wersję, stare zostają).
- Treść dokumentu pochodzi z **zapisanej kopii danych** (`documents.snapshot`) budowanej w bazie w chwili wystawienia, więc jest odporna na późniejsze edycje.
- **Wydruk wydania:** „wybierak” pozwala zaznaczyć, które wpisy dziennika (krok, notatka, czas), ustalenia i rekomendacje z ostatniego raportu, punkty notatek i komunikaty dla klienta trafią na papier. Domyślnie nic nie jest zaznaczone (D24).
- Kartka A4 jest czytelna także przy bardzo długim opisie usterki (kolejne strony, nic nie jest ucięte).

**Dlaczego:** serwis drukuje i podpisuje na papierze; PDF-y nie są archiwizowane (D9), bo drugie źródło prawdy tylko by zbierało rozbieżności. Brak domyślnych zaznaczeń chroni przed przypadkowym ujawnieniem klientowi wewnętrznych uwag.

## 16. Komunikaty dla klienta

**Moduł:** `src/modules/messages/`.

Osobna sekcja „Dla klienta” (D36): pracownik pisze **szkic** (do 600 znaków), **publikuje** go (wtedy można go wybrać na wydruk) albo **wycofuje**. Poprawka opublikowanego komunikatu to nowy szkic powiązany ze starym; opublikowany zostaje na liście obok poprawki. Są domyślne teksty statusów jako podpowiedzi (nie zapis). Nie ma portalu klienta.

**Dlaczego:** serwis komunikuje się z klientem telefonem i papierem. Zapis komunikatów w systemie daje ślad, co obiecano, bez budowy portalu, którego nikt nie potrzebuje.

## 17. Przebieg (oś czasu) i podsumowanie

**Moduły:** `src/modules/orders/` (`timeline.ts`, `feed.ts`, `feed-view.tsx`, `summary.ts`, `order-summary.tsx`).

- **Przebieg** to jedna oś zdarzeń zlecenia, domyślnie od najnowszego, z filtrami **Diagnozy, Prace, Notatki, Klient, Zmiany**. Zawiera przyjęcie, zmiany statusów, techników, diagnozy, wpisy dziennika, **odcinki pomiaru**, notatki i ich wycofania, komunikaty (szkic, publikacja, wycofanie), pauzy i wznowienia SLA, kontrole, wydanie lub zwrot, dokumenty i **usunięcie zlecenia**.
- Zdarzenia z jednej transakcji mają ten sam czas, więc o kolejności decyduje rodzaj (np. przyjęcie przed statusem), a czasy porównujemy z dokładnością do mikrosekund.
- **Podsumowanie realizacji** (pod usterką) pokazuje: diagnozę, czas pracy z liczbą techników i sesji, liczbę wpisów dziennika, punktów notatek, komunikatów i dokumentów. Liczy się z danych już pobranych na stronie.

**Dlaczego:** jedna oś zastępuje kilka zakładek („dziennik”, „diagnozy”, „historia”), a filtry zachowują wygodę. Podsumowanie stoi pod usterką, nie nad nią, żeby na telefonie główna akcja zostawała na pierwszym ekranie.

## 18. Usuwanie i przywracanie zleceń

**Moduły:** `src/modules/orders/` (`delete-dialog.tsx`, `deleted-banner.tsx`), `src/app/(app)/zlecenia/usuniete/`, baza: `delete_order`, `restore_order`.

Tylko admin, w każdym statusie, z **powodem** (D38). Usunięcie jest **logiczne**: zlecenie znika z list, wyszukiwarki, dokumentów i statystyk, ale zostaje w bazie z numerem i historią, a admin widzi je na liście usuniętych i może je **przywrócić**. Trwający pomiar trzeba wcześniej zakończyć. Usunięte zlecenie jest tylko do odczytu.

**Dlaczego:** fizyczne kasowanie niszczyłoby ciągłość numeracji i historię; błędne zlecenie ma zniknąć z codziennej pracy, ale nie z archiwum.

## 19. Anonimizacja klienta (RODO)

**Moduł:** `src/modules/customers/` (`anonymize-dialog.tsx`), baza: `anonymize_customer`.

Tylko admin, z obowiązkowym **powodem**, **nieodwracalnie**, i tylko gdy klient nie ma otwartych zleceń. Dane osobowe karty, historii zmian, zdjęć danych w dokumentach i wydaniach zamieniają się na „Klient zanonimizowany”; numery zleceń i przebieg zostają. Zdarzenie trafia do audytu. Zanonimizowana karta jest zamrożona.

**Dlaczego:** RODO wymaga możliwości usunięcia danych osobowych bez niszczenia historii finansowo-serwisowej. Okres przechowywania ustalony przez właściciela: 1 rok (365 dni); anonimizacja jest ręczna, bez automatu. Znane ograniczenie: dane wpisane w polach wolnego tekstu nie są automatycznie czyszczone.

## 20. Statystyki

**Moduły:** `src/modules/stats/`, `src/app/(app)/zlecenia/statystyki/`, baza: `stats_orders`, `stats_technicians`.

Ekran `/zlecenia/statystyki` (z „Dziś”), widoczny także dla pracownika. Okres 7, 30 (domyślnie), 90 dni albo rok liczony od przyjęcia zlecenia. Tabele:

- **Czas SLA** według priorytetu: przyjęte, SLA zakończone i trwające, średni czas SLA bez pauz, przekroczenia („2 z 3” albo „brak limitu”).
- **Czas pracy** według priorytetu: średni nakład na zlecenie i średni czas od przyjęcia do zamknięcia.
- **Technicy:** czas z dziennika w okresie (poprawiony wpis liczony raz), liczba zleceń i sesji bez odrzuconych.

Usunięte zlecenia nie wchodzą do liczb. Trzy czasy pozostają osobno.

**Dlaczego:** funkcje bazy tylko do odczytu z uprawnieniami wywołującego (`security invoker`) dają agregaty bez nowych tabel i bez obchodzenia RLS; pracownik widzi je z decyzji właściciela.

## 21. Ustawienia

**Moduły:** `src/app/(app)/ustawienia/page.tsx`, `src/modules/employees/`, `src/modules/services/`, `src/modules/templates/`, `src/modules/sla/`.

- **Pracownicy** (admin): dodawanie, edycja, dezaktywacja, powiązanie z kontem (rola `employee`) i odpięcie.
- **Usługi** (admin): włączanie i wyłączanie pozycji katalogu usług.
- **Szablony** (pracownik i admin): sekcja z listą, filtrem i edycją.
- **Limity SLA:** admin zmienia, pracownik czyta.

## 22. Audyt i historia zmian

**Moduły:** baza (`audit_logs`, `private.write_audit`, `private.audit_events`), `src/modules/customers/changes.ts`.

Każda ważna zmiana zapisuje wpis audytu z **nazwanymi zdarzeniami** (np. `order_received`, `status_changed`, `technician_assigned`, `timer_started`, `time_corrected`, `sla_paused`, `customer_anonymized`) i, dla danych nieosobowych, **starymi i nowymi wartościami** (D35). Pełny audyt czyta tylko admin; pracownik widzi przebieg zlecenia. Historia danych klienta pokazuje **które pola** się zmieniły, bez wartości. W bazie działa też widok kontroli spójności (`private.consistency_problems`), czytany tylko przez właściciela bazy.

**Dlaczego:** audyt odpowiada na „kto i co zmienił”, ale nie może być miejscem wycieku danych osobowych, więc wartości zapisujemy wyłącznie dla pól nieosobowych.

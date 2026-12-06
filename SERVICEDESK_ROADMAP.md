# ServiceDesk 2.0 — Roadmap projektu

**Wersja dokumentu:** 1.1 (2026-12-05: zatwierdzone poprawki statusów, wydania i modelu danych; użytek prywatny; osobne konto Supabase. Oryginał: `docs/SERVICEDESK_ROADMAP_v1.0.md`)  
**Status:** Plan wdrożenia  
**Produkt:** ServiceDesk  
**Docelowa wersja:** 2.0  
**Interfejs:** język polski  
**Strefa czasowa:** Europe/Warsaw

**Rozszerzenie (zatwierdzone 2026-12-05, niewdrożone):** `SERVICEDESK_SPEC_ADDENDUM.md` (D28–D39), etapy w `SERVICE_DESK_EXTENSIONS_PLAN.md`. Przy konflikcie z tym dokumentem obowiązuje rozszerzenie.

---

# 1. Cel projektu

ServiceDesk to wewnętrzna aplikacja internetowa do kompleksowego zarządzania zleceniami serwisowymi.

Użytek jest prywatny: serwis nie jest świadczony odpłatnie.

System ma obsługiwać cały podstawowy proces serwisowy:

1. Przyjęcie urządzenia od klienta.
2. Utworzenie lub odnalezienie klienta w bazie.
3. Rejestrację urządzenia i jego stanu.
4. Nadanie unikalnego numeru zlecenia.
5. Przypisanie pracownika przyjmującego i technika.
6. Zarządzanie kolejkami serwisowymi.
7. Zmianę statusów zlecenia.
8. Prowadzenie diagnostyki.
9. Rejestrowanie czynności wykonanych przez techników.
10. Przygotowanie dokumentu przyjęcia i wydania.
11. Zachowanie historii operacji i zmian.
12. Wydanie urządzenia klientowi.

Aplikacja ma zastąpić rozproszone, ręczne zarządzanie zleceniami jednym spójnym systemem.

## Główne założenia

- Jedno zlecenie dotyczy dokładnie jednego urządzenia.
- Jeden klient może mieć wiele zleceń.
- Jedno zlecenie może obejmować wiele usług.
- Osoba przyjmująca zlecenie i technik odpowiedzialny za naprawę to odrębne pola.
- Technik może pozostać nieprzypisany.
- Historia zlecenia musi być zachowana.
- Dokumenty wystawione wcześniej nie mogą zmieniać się po aktualizacji danych klienta.
- Numeracja musi być bezpieczna przy równoczesnym tworzeniu zleceń.

---

# 2. Zakres MVP

## 2.1. Funkcjonalności obowiązkowe

| Moduł | Zakres |
|---|---|
| Uwierzytelnianie | Jedno konto administratora |
| Dashboard | Podsumowanie pracy serwisu |
| Klienci | Dodawanie, wyszukiwanie i edycja |
| Pracownicy | Wiktor, Łukasz, Kuba, Mateusz |
| Zlecenia | Tworzenie, edycja i przegląd |
| Urządzenia | Laptop, komputer stacjonarny, GPU, smartfon |
| Numeracja | Automatyczna i atomowa |
| Usługi | Naprawa, upgrade, odzyskiwanie danych |
| Kolejki | Według techników i zleceń nieprzypisanych |
| Statusy | Kontrolowane przejścia |
| Diagnostyka | Historyczne raporty techniczne |
| Work Logs | Dziennik czynności techników |
| Dokumenty | Potwierdzenie przyjęcia i wydania A4 |
| Audyt | Historia istotnych operacji |
| Wyszukiwarka | Numer, telefon, nazwisko, model, numer seryjny |

## 2.2. Funkcjonalności poza MVP

Nie implementować bez osobnej decyzji:

- Kosztorysy i akceptacje klienta.
- Historia kontaktów.
- Zdjęcia urządzeń.
- Gwarancje producenta i gwarancje po naprawie.
- Magazyn części.
- Płatności i faktury.
- SMS i e-mail.
- Indywidualne konta pracowników.
- Portal klienta.
- Rozbudowany moduł reklamacji.
- AI do diagnostyki.

Elementy te stanowią backlog kolejnych wersji.

---

# 3. Technologia i architektura

## Frontend i backend

- Next.js App Router
- TypeScript strict
- React
- Tailwind CSS
- shadcn/ui
- React Hook Form
- Zod
- Next.js Server Actions
- Route Handlers

## Baza i usługi

- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Row Level Security
- Migracje SQL

## Testowanie i wdrażanie

- Vitest
- Playwright
- GitHub
- Vercel

## Architektura

Modularny monolit.

Nie tworzyć mikroserwisów. Logikę biznesową rozdzielać na moduły domenowe.

GitHub przechowuje kod, migracje i dokumentację.

Supabase przechowuje rzeczywiste dane aplikacji.

Vercel obsługuje wdrożenie aplikacji (plan Hobby, tylko dopóki użytek pozostaje niekomercyjny).

Supabase: osobne konto przeznaczone dla tego projektu.

## Środowiska

Obowiązkowo oddzielić:

1. Local Development.
2. Supabase Development.
3. Vercel Preview.
4. Supabase Production.
5. Vercel Production.

Preview może korzystać z Development, ale nie może operować na produkcyjnych danych.

Seed testowy nie może być uruchamiany na produkcji.

---

# 4. Numeracja zleceń

Format:

`serwis234628/YYYY/MM/xxxxx`

Przykład:

`serwis234628/2026/12/00001`

Zasady:

- Rok i miesiąc określane według Europe/Warsaw.
- Licznik resetuje się co miesiąc.
- Numer jest unikalny.
- Numer jest niezmienny.
- Anulowanie zlecenia nie zwalnia numeru.
- Dopuszczalne są luki w numeracji.
- Równoczesne utworzenie zleceń nie może powodować kolizji.
- Ponowienie żądania nie może tworzyć duplikatu.

Numerowanie musi być realizowane atomowo w PostgreSQL.

Tworzenie zlecenia powinno odbywać się w jednej transakcji.

Wymagany jest idempotency key.

---

# 5. Model danych

Docelowo system ma posiadać 17 głównych tabel (13 pierwotnych, `order_parts`, `quality_checks`, `order_releases` i `work_timers`).

| Tabela | Przeznaczenie |
|---|---|
| customers | Klienci |
| employees | Pracownicy |
| service_orders | Zlecenia |
| devices | Urządzenia |
| service_catalog | Katalog usług |
| order_services | Usługi przypisane do zleceń |
| order_parts | Lista części przy składaniu komputera |
| monthly_counters | Liczniki numeracji |
| order_status_history | Historia statusów |
| order_assignments | Historia przypisań techników |
| audit_logs | Audyt operacji |
| diagnostics | Raporty diagnostyczne |
| work_logs | Dziennik czynności |
| documents | Dokumenty i ich snapshoty |
| quality_checks | Wyniki kontroli jakości |
| order_releases | Wydanie lub zwrot urządzenia |

## Kluczowe relacje

- customers 1:N service_orders
- service_orders 1:1 devices
- service_orders 1:N order_services
- service_orders 1:N order_status_history
- service_orders 1:N order_assignments
- service_orders 1:N diagnostics
- service_orders 1:N work_logs
- service_orders 1:N documents
- service_orders 1:N quality_checks
- service_orders 1:0..1 order_releases

## Kluczowe ograniczenia

- `devices.order_id` musi być UNIQUE.
- `service_orders.order_number` musi być UNIQUE.
- `service_orders.idempotency_key` musi być odpowiednio zabezpieczony przed ponownym użyciem.
- Aktywne przypisanie technika: maksymalnie jedno na zlecenie.
- `order_releases.order_id` musi być UNIQUE.
- Wpisy `quality_checks` i `order_releases` nie są nadpisywane.
- Historycznych pracowników nie usuwać fizycznie.
- Nie przechowywać haseł i PIN-ów do urządzeń w zwykłych polach bazy.

---

# 6. Pracownicy i odpowiedzialność

Pracownicy:

1. Wiktor
2. Łukasz
3. Kuba
4. Mateusz

System ma rozróżniać:

- osobę przyjmującą urządzenie,
- technika odpowiedzialnego za zlecenie,
- uwierzytelnionego administratora wykonującego operację.

W bazie należy zachować rozdział:

- `actor_id` — uwierzytelniony użytkownik.
- `received_by` — osoba przyjmująca.
- `assigned_technician` — przypisany technik.
- `order_assignments` — historia zmian przypisań.

**Ważne:** jedno konto administratora nie pozwala wiarygodnie ustalić, który pracownik fizycznie wykonał operację. System nie może przedstawiać wyboru pracownika jako dowodu jego uwierzytelnienia.

---

# 7. Obsługiwane urządzenia

## Laptop

- Producent
- Model
- Numer seryjny
- System operacyjny
- Informacja o przekazaniu danych dostępowych
- Informacja o zachowaniu danych

## Komputer stacjonarny

- CPU
- GPU
- MOBO
- RAM
- PSU
- Dysk
- System operacyjny
- Informacja o zachowaniu danych

## Karta graficzna

- Producent
- Model
- Numer seryjny

## Smartfon

- Producent
- Model
- Numer seryjny lub IMEI
- Informacja o blokadzie
- Informacja o przekazaniu kodu

Nie zapisywać samego kodu blokady.

## Wspólne dane urządzeń

- Stan wizualny.
- Checklista uszkodzeń.
- Informacja, czy urządzenie się uruchamia.
- Informacja o blokadzie dostępu.
- Uwagi.
- Akcesoria.
- Opis usterki zgłoszonej przez klienta.

---

# 8. Usługi serwisowe

Katalog usług MVP:

- Naprawa.
- Upgrade / modernizacja.
- Odzyskiwanie danych.
- Składanie komputera (D19, 2026-12-05): tylko komputer stacjonarny, z listą części (rodzaj, nazwa i model, ilość, numer seryjny, kto dostarcza, cena za sztukę) i sumą. To nie magazyn części ani kosztorys z akceptacją klienta.

Jedno zlecenie może mieć wiele usług.

Każda usługa ma własny opis.

Katalog powinien umożliwiać aktywowanie i dezaktywowanie pozycji bez usuwania historii.

---

# 9. Statusy zleceń

| Kod | Nazwa |
|---|---|
| received | Przyjęte |
| waiting_diagnostics | Oczekuje na diagnostykę |
| diagnostics | W diagnostyce |
| waiting_customer | Oczekuje na decyzję klienta |
| waiting_parts | Oczekuje na części |
| in_progress | W realizacji |
| quality_check | Kontrola jakości |
| ready_for_pickup | Gotowe do odbioru |
| completed | Wydane klientowi |
| cancelled | Anulowane |
| uneconomical | Naprawa nieopłacalna |

## Dozwolone przejścia

- received → waiting_diagnostics
- waiting_diagnostics → diagnostics
- diagnostics → waiting_customer
- diagnostics → waiting_parts
- diagnostics → in_progress
- diagnostics → uneconomical
- diagnostics → quality_check (tylko gdy nie stwierdzono usterki)
- waiting_customer → in_progress
- waiting_customer → uneconomical
- waiting_parts → in_progress
- in_progress → waiting_parts
- in_progress → waiting_customer
- in_progress → quality_check
- quality_check → in_progress
- quality_check → ready_for_pickup
- ready_for_pickup → completed
- received, waiting_diagnostics, diagnostics, waiting_customer, waiting_parts, in_progress, quality_check → cancelled

Anulowanie wymaga uzasadnienia.

## Zwrot urządzenia po anulowaniu lub nieopłacalnej naprawie

Statusy `cancelled` i `uneconomical` są końcowe i nie zmieniają się przy zwrocie.

Zwrot urządzenia zapisuje się w `order_releases` i wystawia się dokument wydania z powodem zwrotu. Kontrola jakości nie jest wtedy wymagana.

Zlecenie anulowane lub nieopłacalne bez zapisanego zwrotu jest widoczne jako „Do zwrotu”.

Zmiana statusu musi być walidowana po stronie serwera.

Każda zmiana musi być zapisana w `order_status_history`.

`completed` oznacza faktyczne wydanie urządzenia klientowi, a nie samo zakończenie naprawy.

Przejście do `completed` wymaga zapisania wydania i wystawienia dokumentu wydania.

---

# 10. Diagnostyka i Work Logs

## Diagnostyka

Raport diagnostyczny zawiera:

- technika,
- objawy,
- wykonane testy,
- ustalenia,
- rekomendacje,
- wynik,
- datę utworzenia.

Możliwe wyniki:

- repairable
- not_repairable
- no_fault_found
- data_recovery_required
- further_diagnostics_required

Wiele raportów dla jednego zlecenia.

Nie nadpisywać poprzednich raportów.

Korekta przez nowy wpis.

## Work Logs

Dziennik czynności powinien rejestrować:

- pracownika,
- rodzaj czynności,
- opis,
- czas pracy w minutach — opcjonalnie,
- datę utworzenia.

Rodzaje czynności:

- diagnostyka,
- naprawa,
- wymiana podzespołu,
- testowanie,
- instalacja systemu,
- konfiguracja,
- odzyskiwanie danych,
- inne.

Czas pracy nie jest tym samym co czas przebywania urządzenia w serwisie.

Korekty powinny być dokonywane przez nowe wpisy.

---

# 11. Dokumenty

Dwa niezależne dokumenty A4:

## Potwierdzenie przyjęcia

Zawiera:

- numer zlecenia,
- datę przyjęcia,
- dane klienta,
- dane urządzenia,
- numer seryjny,
- opis usterki,
- usługi,
- stan wizualny,
- akcesoria,
- informację o danych,
- osobę przyjmującą,
- miejsca na podpisy,
- wersję warunków przyjęcia.

## Potwierdzenie wydania

Zawiera:

- numer zlecenia,
- datę wydania,
- dane klienta,
- dane urządzenia,
- wykonane prace,
- wynik kontroli jakości,
- zwrócone akcesoria,
- uwagi,
- osobę wydającą,
- potwierdzenie odbioru,
- miejsca na podpisy.

Przy zwrocie po anulowaniu lub nieopłacalnej naprawie dokument zawiera powód zwrotu, a wynik kontroli jakości jest pomijany.

## Technologia dokumentów

- HTML + CSS Print.
- Format A4.
- Białe tło.
- Wydruk z przeglądarki.
- Snapshot danych w tabeli `documents`.
- Reprint ze snapshotu.
- Korekta przez nową wersję dokumentu.
- Oryginalny dokument pozostaje niezmieniony.

`storage_path` może pozostać nullable w MVP.

Jeżeli PDF-y mają być archiwizowane, trzeba to jawnie wdrożyć.

---

# 12. Moduły interfejsu

Nawigacja:

1. Dashboard.
2. Nowe zlecenie.
3. Wszystkie zlecenia.
4. Nieprzypisane.
5. Baza klientów.
6. Kolejki techników.
7. Diagnostyka.
8. Dziennik pracy.
9. Dokumenty.
10. Ustawienia.

## Szczegóły zlecenia

Centralny ekran z zakładkami:

- Podsumowanie.
- Urządzenie.
- Diagnostyka.
- Dziennik pracy.
- Historia.
- Dokumenty.

## Dashboard

Karty statystyk:

- Przyjęte dzisiaj.
- Przyjęte w miesiącu.
- Realizowane.
- Oczekujące na diagnostykę.
- Oczekujące na części.
- Gotowe do odbioru.
- Przeterminowane.
- Nieprzypisane.
- Do zwrotu.

Dodatkowo:

- ostatnie zlecenia,
- globalna wyszukiwarka.

## Wyszukiwarka

Obsługiwane kryteria:

- numer zlecenia,
- numer telefonu,
- nazwisko,
- model urządzenia,
- numer seryjny.

Skrót klawiszowy:

- Ctrl+K
- Cmd+K

---

# 13. Bezpieczeństwo i integralność danych

Obowiązkowe:

1. RLS na każdej tabeli dostępnej przez Supabase Data API.
2. Publiczna rejestracja wyłączona.
3. Dostęp anon do danych wyłączony.
4. Role administratora w zaufanym `app_metadata`, nigdy w edytowalnym `user_metadata`.
5. `service_role` nigdy nie trafia do przeglądarki.
6. Serwerowa walidacja danych.
7. Kontrola uprawnień każdej operacji.
8. Walidacja przejść statusów.
9. Atomowe tworzenie zlecenia.
10. Idempotency key.
11. Audyt operacji.
12. Brak sekretów w logach.
13. Prywatny Storage.
14. Ochrona danych osobowych.
15. Test odtworzenia backupu.

Backup PostgreSQL i Storage należy traktować jako osobne zagadnienia.

Samo posiadanie backupu nie oznacza, że procedura odtworzenia działa.

---

# 14. Plan realizacji

## P0.1 — Bootstrap

Status: DONE (2026-12-05), na GitHubie. Dowody w `TEST_REPORT.md`.

Cel:
Przygotowanie poprawnej podstawy aplikacji.

Zadania:
- Utworzenie lub audyt repozytorium.
- Konfiguracja Next.js.
- TypeScript strict.
- Tailwind.
- shadcn/ui.
- Konfiguracja lint i formatowania.
- Struktura katalogów.
- `.env.example`.
- README.
- Podstawowy layout.

Rezultat:
Aplikacja uruchamia się lokalnie i przechodzi build.

Bramka:
Brak błędów TypeScript, lint i build.

## P0.2 — GitHub i Vercel

Zadania:
- Konfiguracja repozytorium.
- Gałęzie main, develop.
- Preview deployments.
- Production deployment.
- Zmienne środowiskowe.
- CI.

Rezultat:
Działający pipeline wdrożeniowy.

Bramka:
Preview i Production korzystają z właściwych konfiguracji.

## P0.3 — Supabase Auth

Status: PARTIAL (2026-12-05). Lokalnie DONE (T01–T03), chmura PARTIAL (rejestracja wyłączona, konto administratora jest, logowanie w podglądzie Vercel działa).

Zadania:
- Konfiguracja Supabase.
- Logowanie administratora.
- Ochrona tras.
- Wyłączenie publicznej rejestracji.
- Middleware lub odpowiednia kontrola sesji.
- Obsługa wylogowania.

Rezultat:
Dostęp do aplikacji wymaga uwierzytelnienia.

Bramka:
Anonimowy użytkownik nie ma dostępu do chronionych ekranów ani danych.

## P0.4 — Migracje i RLS

Status: PARTIAL (2026-12-05). Lokalnie DONE (13 tabel, czysta baza), baza w chmurze: migracje zastosowane; `quality_checks` i `order_releases` dodane w P0.10.

Zadania:
- Utworzenie typów ENUM.
- Migracje tabel.
- Klucze obce.
- Ograniczenia.
- Indeksy.
- RLS.
- Polityki dostępu.
- Testy bezpieczeństwa.

Rezultat:
Bezpieczny i wersjonowany model danych.

Bramka:
Migracje działają na czystej bazie Development.

## P0.5 — Klienci i pracownicy

Status: PARTIAL (2026-12-05). Lokalnie DONE (T04–T06), chmura: migracje zastosowane, aplikacja niesprawdzona. Bez usuwania klientów (D17).

Zadania:
- CRUD klientów.
- Normalizacja telefonów.
- Wyszukiwanie.
- Obsługa współdzielonych numerów.
- CRUD pracowników.
- Seed czterech pracowników.
- Dezaktywacja pracowników.

Rezultat:
Działająca baza klientów i pracowników.

Bramka:
Można odnaleźć i ponownie wykorzystać klienta bez tworzenia niepotrzebnych duplikatów.

## P0.6 — Urządzenia i usługi

Status: PARTIAL (2026-12-05). Lokalnie DONE (schematy, baza, formularz bez zapisu zlecenia), chmura: migracje zastosowane, aplikacja niesprawdzona. D14, D15, D19 zatwierdzone.

Zadania:
- Formularze czterech typów urządzeń.
- Walidacja danych.
- Checklista uszkodzeń.
- Specyfikacje urządzeń.
- Katalog usług.
- Przypisywanie wielu usług.

Rezultat:
Kompletny model przyjęcia urządzenia.

Bramka:
Każdy typ urządzenia zapisuje i odczytuje właściwe dane.

## P0.7 — Numeracja i zlecenia

Status: PARTIAL (2026-12-05). Lokalnie DONE (funkcje bazy, T14–T16, T26, T27), chmura: migracje zastosowane, aplikacja niesprawdzona. Ekran zapisu w P0.8.

Zadania:
- Funkcja PostgreSQL create_service_order().
- Atomowy licznik miesięczny.
- Numeracja według Europe/Warsaw.
- Idempotency key.
- Transakcyjne tworzenie zlecenia.
- Tworzenie urządzenia.
- Tworzenie usług.
- Początkowa historia statusu.
- Audyt.
- Obsługa przypisania technika.

Rezultat:
Działające tworzenie zleceń.

Bramka:
Brak kolizji numerów przy równoczesnych zapisach i brak duplikatów po retry.

## P0.8 — Formularz przyjęcia

Status: PARTIAL (2026-12-05). Lokalnie DONE (T07–T13 w przeglądarce), chmura: migracje zastosowane, aplikacja niesprawdzona. D5 i D13 zatwierdzone. Zakładki zlecenia: Podsumowanie i Urządzenie.

Zadania:
- Formularz klienta.
- Wybór istniejącego klienta.
- Formularz urządzenia.
- Usługi.
- Osoba przyjmująca.
- Technik.
- Priorytet.
- Termin.
- Walidacja.
- Podsumowanie przed zapisem.

Rezultat:
Pełny proces przyjęcia.

Bramka:
Można utworzyć zlecenie dla każdego rodzaju urządzenia.

## P0.9 — Kolejki i statusy

Status: PARTIAL (2026-12-05). Lokalnie DONE (T13, T17, T18, T32), chmura: migracje zastosowane, aplikacja niesprawdzona. D2 zatwierdzone. `diagnostics → quality_check` odblokowane w P0.11.

Zadania:
- Lista wszystkich zleceń.
- Filtry.
- Kolejka nieprzypisanych.
- Kolejki techników.
- Zmiana statusów.
- Historia statusów.
- Priorytety.
- Wyszukiwarka.

Rezultat:
Możliwość codziennego zarządzania pracą serwisu.

Bramka:
Niedozwolone przejścia statusów są blokowane po stronie serwera.

## P0.10 — Dokumenty A4

Status: PARTIAL (2026-12-05). Lokalnie DONE (T23–T25, T31): kontrola jakości (D6), wydanie i zwrot (D7), wydruki ze snapshotu. Brakuje treści warunków przyjęcia (D8), więc dokument jej nie zawiera. D9 niezatwierdzone: tylko wydruk HTML. Chmura: migracja zastosowana, właściciel zgłosił, że podgląd działa.

D20 (2026-12-05): klient wymaga co najmniej jednej z danych: imię, nazwisko, telefon lub e-mail.

Zadania:
- Szablon przyjęcia.
- Szablon wydania (także zwrot po anulowaniu i nieopłacalnej naprawie).
- Zapis kontroli jakości i wydania.
- Snapshot danych.
- Reprint.
- Wersjonowanie.
- Kontrola wydruku.

Rezultat:
Dwa kompletne dokumenty A4.

Bramka:
Zmiana danych klienta nie modyfikuje wcześniej wystawionego dokumentu.

## P0.11 — Diagnostyka

Status: PARTIAL (2026-12-05). Lokalnie DONE (T19, T20). D21: obowiązkowe tylko technik i wynik. D22: raport w każdym otwartym statusie. Chmura: migracja zastosowana, zapis raportu w podglądzie niesprawdzony.

Zadania:
- Formularz raportu.
- Lista raportów.
- Wyniki diagnostyki.
- Historia raportów.
- Powiązanie z technikiem.

Rezultat:
Pełna historia diagnostyki zlecenia.

Bramka:
Nowy raport nie nadpisuje poprzedniego.

## P0.12 — Work Logs

Status: PARTIAL (2026-12-05). Lokalnie DONE (T21, T22). D23: pracownik, rodzaj i notatka obowiązkowe, czas opcjonalny, wpisy w otwartym zleceniu, korekta dowolnego aktualnego wpisu. D24: przy wydaniu i zwrocie dla każdego wpisu osobno wybiera się krok, notatkę i czas, a z ostatniego raportu ustalenia i rekomendacje; domyślnie nic; nowa wersja wydania pozwala zmienić wybór. Chmura: migracja zastosowana, dziennik w podglądzie niesprawdzony. D25 (stoper): na „Podsumowaniu” play i pauza mierzą czas kroku, „Zakończ krok” z notatką tworzy wpis dziennika; lokalnie DONE, migracja stopera w chmurze zastosowana, stoper w podglądzie niesprawdzony.

Zadania:
- Formularz czynności.
- Typy czynności.
- Opis.
- Czas pracy.
- Autor.
- Historia.
- Korekty przez nowe wpisy.

Rezultat:
Dziennik pracy technika.

Bramka:
Każdy wpis zachowuje autora i datę.

## P0.13 — Audyt i historia

Status: PARTIAL (2026-12-05). Lokalnie DONE. D26: zakładka „Historia” to jedna oś czasu zlecenia, na karcie klienta lista zmienionych pól; bez starych wartości. D27: w zamkniętym zleceniu nie zmienia się technika. Dodane: blokada czyszczenia historii przypisań, kontrola spójności, zapis błędów po stronie serwera. Chmura: migracja zastosowana, kontrola spójności bez problemów, ekrany w podglądzie niesprawdzone.

Zadania:
- Audyt operacji.
- Historia przypisań.
- Historia statusów.
- Kontrola spójności.
- Logowanie błędów.
- Ochrona danych w logach.

Rezultat:
Możliwość odtworzenia historii kluczowych zdarzeń.

Bramka:
Nie ma cichego nadpisywania danych historycznych.

## P0.14 — Testy końcowe

Status: PARTIAL (2026-12-05). D40: odbiór na Development, potem produkcja. Lokalnie: T01–T27 i T30–T32 PASS, T29 (kopia i odtworzenie) PASS na lokalnej bazie, T28 PASS na podglądzie. Do zrobienia: zielony przebieg CI na GitHubie, T29 na bazie w chmurze, ekrany w podglądzie po zalogowaniu, produkcja.

Zadania:
- Testy jednostkowe.
- Testy integracyjne.
- Testy E2E.
- Testy bezpieczeństwa.
- Testy numeracji.
- Testy wydruków.
- Test backup/restore.
- Test wdrożenia.
- Przegląd dokumentacji.
- Odbiór MVP.

Rezultat:
Gotowy ServiceDesk 2.0 MVP.

Bramka:
Wszystkie krytyczne testy akceptacyjne przechodzą.

---

# 15. Testy akceptacyjne

| ID | Test |
|---|---|
| T01 | Logowanie administratora |
| T02 | Dostęp bez logowania zablokowany |
| T03 | Publiczna rejestracja niedostępna |
| T04 | Dodanie klienta |
| T05 | Wyszukiwanie po telefonie |
| T06 | Ponowne użycie klienta bez duplikatu |
| T07 | Utworzenie zlecenia laptopa |
| T08 | Utworzenie zlecenia komputera stacjonarnego |
| T09 | Utworzenie zlecenia GPU |
| T10 | Utworzenie zlecenia smartfona |
| T11 | Wiele usług na jednym zleceniu |
| T12 | Oddzielny przyjmujący i technik |
| T13 | Brak technika trafia do kolejki nieprzypisanych |
| T14 | Poprawna numeracja |
| T15 | Równoczesne zapisy bez kolizji |
| T16 | Retry bez duplikatu |
| T17 | Historia technika |
| T18 | Historia statusów |
| T19 | Dodanie diagnostyki |
| T20 | Kolejne raporty bez nadpisywania |
| T21 | Work Log z autorem i datą |
| T22 | Korekta Work Log |
| T23 | Wydruk przyjęcia |
| T24 | Wydruk wydania |
| T25 | Zmiana danych klienta nie zmienia starego dokumentu |
| T26 | Anulowanie nie zwalnia numeru |
| T27 | Zmiana miesiąca resetuje licznik |
| T28 | Deployment zachowuje dane |
| T29 | Backup i restore |
| T30 | Dostęp anonimowy do danych odrzucony |
| T31 | Zwrot urządzenia po anulowaniu i po nieopłacalnej naprawie z dokumentem wydania |
| T32 | Dodatkowe przejścia statusów działają, a pozostałe są odrzucane |

---

# 16. Definition of Done

Projekt można uznać za gotowy do odbioru, gdy:

- [ ] Repozytorium GitHub działa.
- [ ] Vercel automatycznie publikuje aplikację.
- [ ] Development i Production są rozdzielone.
- [ ] Supabase jest poprawnie skonfigurowany.
- [ ] Administrator może się zalogować.
- [ ] RLS działa na wszystkich wymaganych tabelach.
- [ ] Publiczny dostęp do danych jest zablokowany.
- [ ] Sekrety nie występują w frontendzie.
- [ ] Backup został przetestowany.
- [ ] Cztery rodzaje urządzeń działają.
- [ ] Baza klientów i wyszukiwanie działają.
- [ ] Numeracja jest atomowa i idempotentna.
- [ ] Osoba przyjmująca i technik są rozdzieleni.
- [ ] Kolejki i zlecenia nieprzypisane działają.
- [ ] Statusy i historia działają.
- [ ] Diagnostyka działa.
- [ ] Work Logs działają.
- [ ] Dokument przyjęcia działa.
- [ ] Dokument wydania działa.
- [ ] Snapshoty dokumentów działają.
- [ ] Testy krytyczne przechodzą.
- [ ] Build, TypeScript i lint nie zgłaszają błędów.
- [ ] Dokumentacja odpowiada rzeczywistej implementacji.

---

# 17. Punkty wymagające decyzji przed implementacją

Claude nie może samodzielnie podejmować poniższych decyzji biznesowych. Ma je wykryć, przedstawić rekomendacje i poprosić o zatwierdzenie.

1. **data_policy:** jakie dokładnie wartości ENUM mają określać politykę zachowania danych?
2. **waiting_customer:** czy status oznacza oczekiwanie na akceptację kosztów, decyzję o naprawie, czy dowolną decyzję klienta?
3. **Pracownicy nieaktywni:** czy mogą być wybierani przy tworzeniu nowych zleceń, czy tylko występować w historii?
4. **Przypisania:** jak obsługiwać ponowne przypisanie tego samego technika i historię przerw w przypisaniu?
5. **Przyjęcie:** czy technik powinien być wymagany, czy zlecenie może być od początku nieprzypisane?
6. **Kontrola jakości:** jakie minimalne kryteria muszą zostać spełnione przed `ready_for_pickup`?
7. **Wydanie:** jakie dane i potwierdzenia są obowiązkowe przy przejściu do `completed`?
8. **Warunki przyjęcia:** jaka treść zgody/warunków ma znaleźć się na dokumencie i jak rejestrować jej akceptację?
9. **Dokumenty:** czy PDF-y mają być archiwizowane, czy wystarczy wydruk HTML ze snapshotu?
10. **Autoryzacja pracownika:** czy w przyszłości potrzebny będzie PIN lub indywidualne konto, aby wiarygodnie przypisywać operacje do konkretnych pracowników?

---

# 18. Backlog po MVP

Część poniższych tematów przeszła do rozszerzenia (D33: indywidualne konta; D36: komunikaty dla klienta bez portalu). Portal, SMS, e-mail, kosztorysy i płatności zostają w backlogu.

## ServiceDesk 2.1

- Kosztorysy.
- Akceptacja kosztorysów.
- Historia kontaktów.
- Zdjęcia urządzeń.

## ServiceDesk 2.2

- Gwarancje.
- Magazyn części.
- Rezerwacje części.

## ServiceDesk 3.0

- Płatności.
- SMS i e-mail.
- Indywidualne konta pracowników.
- Portal klienta.
- Moduł reklamacji.
- Integracja fakturowania.
- AI wspierające diagnostykę.

---

# 19. Zasady prowadzenia projektu

1. Nie implementować wszystkiego jednocześnie.
2. Każdy etap musi mieć określony rezultat.
3. Nie przechodzić do kolejnego etapu bez sprawdzenia poprzedniego.
4. Nie usuwać działających funkcji podczas refaktoryzacji bez uzasadnienia.
5. Nie omijać testów.
6. Nie stosować testowych danych na produkcji.
7. Nie wykonywać destrukcyjnych migracji bez zgody.
8. Nie zmieniać zatwierdzonych decyzji biznesowych bez zgody.
9. Aktualizować dokumentację po zmianach.
10. Rejestrować znane problemy i dług techniczny.
11. Nie deklarować ukończenia funkcji bez weryfikacji.
12. Raportować rzeczywisty stan projektu, nie oczekiwany.

## Zasada końcowa

ServiceDesk 2.0 MVP ma być stabilnym, bezpiecznym i możliwym do codziennego używania systemem serwisowym.

Priorytetem jest poprawność procesów, integralność danych, bezpieczeństwo i niezawodność, a nie liczba funkcji.

Roadmapa jest planem realizacji. Rzeczywisty stan kodu, bazy i wdrożenia musi być każdorazowo weryfikowany przed oznaczeniem etapu jako ukończonego.

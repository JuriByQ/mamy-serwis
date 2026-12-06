# Nowy interfejs: mapa, wzór wyglądu i parytet funkcji

**Data:** 2026-12-06. Dokument wiąże zatwierdzoną specyfikację (`2026-12-06-przebudowa-ux-design.md`), makietę i cztery plany wykonania. Przy rozbieżności obowiązuje specyfikacja.

**Makieta:** [makiety/uklad-a.html](makiety/uklad-a.html) (otworzyć w przeglądarce; górny pasek przełącza ekrany; dane zmyślone).

## 1. Etapy i plany

| Etap | Ekrany z makiety | Plan | Migracja | Warunek startu |
|---|---|---|---|---|
| U1 | styl, menu, „Dziś”, „Lista zleceń” | `../plans/2026-12-06-u1-nawigacja-dzis-zlecenia.md` | nie | P0.14 zamknięty |
| U2 | „Zlecenie”, telefon: zlecenie | `../plans/2026-12-06-u2-ekran-zlecenia.md` | nie | U1 |
| U3 | „Przyjęcie” | `../plans/2026-12-06-u3-przyjecie-w-krokach.md` | nie | U2 |
| U4 | notatka pod stoperem, wybór na wydruk | `../plans/2026-12-06-u4-notatki-i-wydruk.md` | tak | U3, E1a, E1b, kopia z odtworzeniem (D39) |

Kolejność całości: P0.14 → U1 → U2 → U3 → E1a → E1b → U4 (w ramach E2) → reszta rozszerzenia. Paleta akcji pod Ctrl/Cmd+K: osobny mały etap po U3, bez planu tutaj.

## 2. Wzór wyglądu (wartości z makiety)

| Element | Wartość |
|---|---|
| tło / karta / tekst / tekst drugorzędny / linia | `#f6f6f4` / `#ffffff` / `#17181a` / `#6d7076` / `#e7e7e3` |
| akcent / jasny akcent | `#2f5bea` / `#edf1fe` |
| etykieta niebieska, bursztynowa, czerwona, szara (tekst na tle) | `#2f5bea` na `#edf1fe`, `#96610a` na `#fcf1dc`, `#bd3030` na `#fcebea`, `#55585e` na `#eeeeeb` |
| etykieta zielona | `#126b4b` na `#e5f5ee` (ciemniej niż w makiecie: tam kontrast 4,36:1, poniżej 4,5:1) |
| tekst | 14 px / 1,5, czcionka systemowa; `h1` 23 px, grubość 650, odstęp liter −0,02em |
| menu boczne | 208 px, białe, linia z prawej; „+ Nowe zlecenie” nad pozycjami; aktywna pozycja na tle `#f6f6f4` |
| karta | promień 14 px, odstęp wewnętrzny 18 px 20 px, ramka 1 px w kolorze linii |
| przycisk | promień 9 px, odstęp 9 px 16 px; na telefonie i dotyku wysokość min. 44 px |
| etykieta statusu | pigułka, 12,5 px, grubość 550 |
| filtry-widoki | pigułki; wybrana: tło w kolorze tekstu, biały napis |
| przełącznik trybów | tło `#ecece8`, promień 10 px, wybrany segment biały z lekkim cieniem |
| wyszukiwarka | biała, maks. 460 px, z podpowiedzią „⌘K” |
| ekran zlecenia | kolumny `minmax(0,1fr) 330px`, odstęp 22 px; poniżej 820 px jedna kolumna |
| pasek etapów | 5 kolumn, linia 3 px u góry: wykonane w kolorze tekstu, bieżący w akcencie |
| „Dziś” | 4 karty z liczbą 30 px („Po terminie” czerwona, „Do odbioru” zielona) |
| wiersz listy | krótki numer, urządzenie i klient, pod spodem technik i termin, etykieta po prawej |

**Odbiór wyglądu w każdym etapie:** makieta i aplikacja obok siebie przy 1280×800 i 375×812; sprawdzić tabelę powyżej; różnice zamierzone są w rozdziale 4, inne się poprawia. Wynik przeglądu trafia do `TEST_REPORT.md`.

## 3. Parytet: każda obecna funkcja ma nowe miejsce

| Dziś | Po przebudowie | Etap | Dowód |
|---|---|---|---|
| Dashboard, 9 kart | „Dziś”: 4 liczby, dwie listy, przyjęte dzisiaj i w miesiącu; pozostałe karty to widoki i filtr statusu | U1 | `workflow.spec`, `orders-views.spec` |
| Wszystkie zlecenia, filtry, szukanie | „Zlecenia”, tryb „Lista”, filtry od razu | U1 | `orders-views.spec`, `orders.spec` |
| Nieprzypisane | widok „Bez technika” | U1 | `layout.spec` (przekierowanie) |
| Kolejki techników | tryb „Według techników” | U1 | `orders-views.spec` |
| Diagnostyka | widok „Diagnostyka”, tryb „Aktywność” → „Diagnozy” | U1 | `diagnostics.spec` |
| Dziennik pracy | tryb „Aktywność” → „Prace” | U1 | `work-logs.spec`, `orders-views.spec` |
| Dokumenty (lista) | tryb „Aktywność” → „Dokumenty” | U1 | `orders-views.spec` |
| Wyszukiwarka, Ctrl/Cmd+K | bez zmian, nowy wygląd | U1 | `layout.spec` |
| Klienci, karta i historia klienta, Ustawienia, logowanie | ten sam układ, nowy styl | U1 | `customers.spec`, `employees.spec`, `auth.spec` |
| Formularz „Status” | pasek etapów, główny przycisk, „•••”, okno z notatką | U2 | `order-screen.spec`, `workflow.spec` |
| Zmiana technika | karta boczna | U2 | `workflow.spec` |
| Stoper, 8 wierszy | licznik, wybór czynności, wiersze innych otwartych pomiarów | U2 | `timer.spec` |
| Kontrola jakości, wydanie, zwrot | główny przycisk otwiera ten sam formularz | U2 | `documents.spec`, `history.spec` |
| Zakładki Diagnostyka i Dziennik | „+ Dodaj wpis”, pełna treść w „Przebiegu”, korekta przy wpisie | U2 | `diagnostics.spec`, `work-logs.spec` |
| Zakładka Historia | „Przebieg” z filtrami | U2 | `history.spec` |
| Zakładki Urządzenie i Dokumenty, sekcje Przyjęcie, Usługi, Części | zwijane sekcje z boku | U2 | `order-screen.spec`, `documents.spec` |
| Przyjęcie na jednej stronie | 4 kroki, wszystkie pola | U3 | `intake.spec`, `order-form.ts` |
| Wydruki A4 | bez zmian; nowa sekcja notatek | U4 | `documents.spec`, `notes.spec` |

**Lepiej niż dziś:** filtry bez przycisku; widoczny etap i jeden oczywisty następny krok; jedna oś z pełną treścią i filtrami; powrót do tej samej listy; liczba wcześniejszych zleceń klienta; wyszukiwanie klienta w trakcie pisania; dolny pasek akcji na telefonie; notatki pisane Enterem z wyborem na wydruk.

## 4. Gdzie plany różnią się od makiety

| Makieta | W planach | Powód |
|---|---|---|
| lista wyboru priorytetu na zleceniu | tylko odczyt | edycja to E4 (spec 6.3) |
| „Wydruk dla klienta…” w trakcie naprawy | wybór notatek tylko przy wydaniu, zwrocie i nowej wersji | spec 8 |
| „Zapisz i drukuj potwierdzenie” | „Zapisz zlecenie”, potem „Drukuj potwierdzenie przyjęcia” na ekranie zlecenia | dokument powstaje przy zapisie jak dziś; drukowanie to osobne kliknięcie |
| „Szukaj lub wykonaj akcję…” | tylko szukanie | paleta po U3 (spec 9) |
| typy „Konsola”, „Inne”; przykładowe usługi i uszkodzenia | 4 obecne typy i listy z systemu | makieta ma dane przykładowe; nowe typy wymagają zmiany bazy |
| zielona etykieta `#17805a` | `#126b4b` | czytelność |

**Zgodnie z makietą, choć warto wiedzieć:**

- Nagłówek zlecenia to „urządzenie · klient”; numer jest mniejszym tekstem nad nim.
- Na telefonie na ekranie zlecenia dolny pasek akcji zastępuje menu; wraca się odnośnikiem „←”.
- „Przebieg” pokazuje najnowsze na górze. Obecna historia (D26) idzie od najstarszego, więc U2 dodaje przełącznik „Od najstarszego”.

## 5. Praca równoległa (stan z 2026-12-06)

- **E1a i E1b:** commit `c188768` (E1a) leży na gałęzi `feature/e1b-roles` w `.claude/worktrees/e1a-audit`. To zmienia kolejność z rozdziału 1 (U1–U3 miały iść przed E1a). U1–U3 nie zależą od tych migracji, ale przed startem U1 trzeba ustalić gałąź bazową. Jeśli E1b wejdzie wcześniej, każdy plan U zaczyna się od sprawdzenia, które przyciski i ekrany ograniczają role.
- **Logo „mamyserwis”:** `2026-12-06-logo-design.md` czeka na akceptację. Dotyczy tego samego menu i tytułów co U1, więc wchodzi razem z U1 albo po nim i ma własny zakres; plany U1–U4 go nie obejmują.

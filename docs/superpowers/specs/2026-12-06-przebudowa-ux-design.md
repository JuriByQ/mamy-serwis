# ServiceDesk: przebudowa układu i UX (wariant A)

**Data:** 2026-12-06. **Status:** zatwierdzony przez właściciela 2026-12-06, razem z propozycjami [P] i odstępstwami z rozdziału 11. Kod aplikacji, baza i chmura bez zmian.

**Makiety (poglądowe):** [makiety/uklad-a.html](makiety/uklad-a.html); wzór wyglądu i parytet funkcji: [2026-12-06-nowy-ui-mapa.md](2026-12-06-nowy-ui-mapa.md). Przy rozbieżności obowiązuje ten dokument. Pola, usługi i dane w makietach są przykładowe.

Oznaczenia: **[W]** decyzja właściciela z rozmowy, **[P]** propozycja autora do akceptacji razem z dokumentem.

## 1. Cel i powód

System ma być prosty, minimalistyczny i intuicyjny, zachować funkcje i dawać duże możliwości **[W]**. Dziś „idzie się zgubić”: za dużo osobnych zakładek **[W]**.

Stan wyjściowy (przegląd lokalny, 2026-12-06):

- menu ma 10 pozycji, ekran zlecenia 6 zakładek;
- ekran zlecenia otwiera się stoperem z 8 wierszami; przy 375×812 status leży ok. 1470 px, a opis usterki ok. 2040 px od góry;
- przyjęcie laptopa to jedna strona z 33 polami, ok. 2300 px przy 1280 px szerokości;
- pulpit ma 9 równorzędnych kart.

## 2. Cele, poza zakresem, porażka

**Cele (mierzalne) [P]:**

- menu: „+ Nowe zlecenie”, Dziś, Zlecenia, Klienci, Ustawienia;
- zlecenie na jednym ekranie bez zakładek;
- przy 375×812 bez przewijania widać numer, klienta, status, usterkę i główną akcję;
- każda obecna funkcja dostępna najwyżej dwoma kliknięciami z ekranu, którego dotyczy;
- notatki pisane Enterem i wybór, które trafią na wydruk **[W]**.

**Poza zakresem:** portal klienta, kosztorysy, płatności, SLA, szablony, role, soft delete (osobne etapy rozszerzenia), nowe reguły statusów, tryb ciemny, własne zapisane filtry.

**Porażka:** znika jakakolwiek obecna funkcja lub reguła; coś wewnętrznego trafia na wydruk bez zaznaczenia; użytkownik nadal musi pamiętać, w której zakładce coś jest.

**Założenie [P]:** głównie jedna osoba obsługuje zlecenie od przyjęcia po wydanie. Niepotwierdzone. Układ nie blokuje dodania widoku „Moje” po wprowadzeniu ról.

## 3. Ograniczenia

- Next.js 16.5 z tego repozytorium (czytać `node_modules/next/dist/docs/`), Tailwind, obecne komponenty.
- Reguły w bazie i `src/modules/orders/status.ts` bez zmian.
- Interfejs po polsku, `Europe/Warsaw`, cele dotykowe min. 44 px, pełna obsługa klawiaturą, status opisany tekstem, nie samym kolorem.
- Przebudowa rusza po wdrożeniu P0.14, bez regresów **[W, wcześniejsze ustalenie o rozszerzeniu; objęcie nim przebudowy to P]**.
- Rozszerzenie D28–D39 obowiązuje; odstępstwa są w rozdziale 11.

## 4. Rozważone podejścia

| Wariant | Opis | Plus | Minus |
|---|---|---|---|
| **A (wybrany [W])** | jeden ekran zlecenia z osią „Przebieg” | wszystko w jednym miejscu | długa historia wymaga filtrów |
| B | ekran prowadzący, tylko bieżący etap | najtrudniej się zgubić | trudno zajrzeć wstecz i działać poza kolejnością |
| C | trzy zakładki: Zlecenie, Przebieg, Dokumenty | najmniejsza przebudowa | nadal trzeba pamiętać, gdzie co jest |

Z B przejęto główny przycisk zależny od etapu.

## 5. Nawigacja i adresy

| Obecne | Nowe miejsce |
|---|---|
| `/` Dashboard | `/` **Dziś** |
| `/zlecenia`, `/zlecenia/nieprzypisane`, `/kolejki` | `/zlecenia`: widoki i tryby |
| `/diagnostyka` | `/zlecenia`: widok „Diagnostyka”; raporty w trybie „Aktywność” |
| `/dziennik` | `/zlecenia`: tryb „Aktywność” |
| `/dokumenty` | `/zlecenia`: tryb „Aktywność”, filtr „Dokumenty”; dokumenty zlecenia na jego ekranie |
| `/dokumenty/[id]` | bez zmian |

Stare adresy i parametry `?zakladka=` przekierowują na odpowiedni widok lub filtr **[P]**.

Telefon: dolny pasek Dziś, Zlecenia, Klienci, Więcej (Ustawienia, wylogowanie) i przycisk „+ Nowe zlecenie” **[P]**. Wyszukiwarka z Ctrl/Cmd+K zostaje na każdym ekranie i działa jak dziś.

## 6. Ekrany

### 6.1. Dziś [P]

- Cztery liczby z odnośnikami: Po terminie, Bez technika, Do odbioru, Otwarte.
- „Wymaga reakcji”: otwarte po terminie, pilne i bez technika; bez powtórzeń.
- „W toku”: pozostałe otwarte (także gotowe do odbioru).
- Po 10 pozycji z „Pokaż wszystkie”.
- Mniejszym tekstem: przyjęte dzisiaj i w miesiącu, z odnośnikami.

### 6.2. Zlecenia

- Widoki: Otwarte (domyślny), Po terminie, Bez technika, Diagnostyka (oczekujące i w diagnostyce), Do odbioru, Do zwrotu, Wszystkie; pod „Więcej”: przyjęte dzisiaj i w miesiącu.
- Filtry status, technik, priorytet działają od razu i zostają w adresie.
- Tryby: **Lista**, **Według techników** (obecne kolejki, z nieaktywnym technikiem mającym otwarte zlecenia), **Aktywność** (ostatnie raporty, wpisy i dokumenty, z obecnymi limitami).
- Zachowane sortowanie kolejek (pilność, termin, wiek) i informacje o obciętych listach.
- Powrót ze zlecenia przywraca ten sam widok i filtry.

### 6.3. Zlecenie [W: układ, P: szczegóły]

Układ: nagłówek (urządzenie, klient, telefon, numer, status, priorytet, „Przeterminowane”), pasek etapów, usterka z akcjami, **Przebieg**; z boku stoper z notatką oraz technik, termin, priorytet i zwijane sekcje.

Termin i priorytet są tylko do odczytu (edycja należy do E4). Makieta pokazuje listę priorytetów; to uproszczenie.

**Pasek etapów:** Przyjęte (`received`) · Diagnoza (`waiting_diagnostics`, `diagnostics`) · Naprawa (`waiting_customer`, `waiting_parts`, `in_progress`) · Kontrola (`quality_check`) · Odbiór (`ready_for_pickup`, `completed`). Przy `cancelled` i `uneconomical` pasek jest wyszarzony z nazwą statusu.

**Główny przycisk i menu „•••”:**

| Status | Główny przycisk | W „•••” |
|---|---|---|
| `received` | Przekaż do diagnostyki | Anuluj |
| `waiting_diagnostics` | Rozpocznij diagnostykę | Anuluj |
| `diagnostics`, bez raportu | Dodaj diagnozę | części, decyzja klienta, naprawa, nieopłacalna, anuluj |
| `diagnostics`, z raportem | Rozpocznij naprawę (przy „brak usterki”: Przekaż do kontroli) | pozostałe dozwolone, Dodaj diagnozę |
| `waiting_customer` | Klient się zgodził: napraw | nieopłacalna, anuluj |
| `waiting_parts` | Części dotarły: napraw | anuluj |
| `in_progress` | Przekaż do kontroli | części, decyzja klienta, anuluj |
| `quality_check` | Wykonaj kontrolę (formularz) | wróć do naprawy, anuluj |
| `ready_for_pickup` | Wydaj sprzęt (formularz) | brak |
| `cancelled`, `uneconomical` bez wydania | Zwróć sprzęt (formularz) | brak |
| po wydaniu lub zwrocie | Drukuj dokument wydania | brak |

Dozwolone przejścia wyznacza `offered()`. Każda zmiana statusu otwiera małe okno z notatką (wymaganą tam, gdzie `needsReason`) i potwierdzeniem. Błędy i konflikt równoczesnej zmiany pokazują się jak dziś.

**Przebieg:** jedna oś z obecnej historii (`timeline.ts`) uzupełniona o pełną treść raportów, wpisów i notatki. Filtry: Wszystko, Diagnozy, Prace, Notatki, Zmiany. „+ Dodaj wpis” otwiera obecny formularz pracy lub diagnozy; korekta wpisu dostępna przy wpisie. Błąd zapisu nie czyści pól. Zlecenie zamknięte jest tylko do odczytu.

**Stoper:** technik, czynność, licznik, Start/Pauza, „Zakończ krok” (obecny formularz, z poprawą czasu i „Odrzuć pomiar”). Każdy otwarty pomiar innej czynności to dodatkowy wiersz. Zasady D25 bez zmian do E6.

**Z boku:** technik (zmiana jak dziś); Urządzenie i akcesoria; Klient (odnośnik); Usługi i części; Przyjęcie (data, osoba); Dokumenty (wszystkie wersje, wystawianie nowych).

**Telefon:** główny przycisk, „+ Wpis” i „Stoper” w dolnym pasku; notatka zwinięta do jednego wiersza i rozwijana **[P]**.

### 6.4. Przyjęcie [P]

Kroki: 1. Klient, 2. Urządzenie, 3. Usterka i usługi, 4. Podsumowanie.

- Wszystkie obecne pola, zależność od typu urządzenia, lista części przy składaniu komputera, ostrzeżenie o powtórzonym telefonie, klucz idempotencji, ostrzeżenie o niewpisywaniu haseł.
- Typ, uszkodzenia, akcesoria i usługi jako duże przełączniki (dostępne jako pola wyboru); rzadsze pola pod „Więcej”, które otwiera się samo, gdy ma błąd.
- Cofanie i skoki między krokami nie kasują danych. Walidacja serwera przed podsumowaniem; błąd prowadzi do właściwego kroku.
- Po zapisie ekran zlecenia z komunikatem i przyciskiem wystawienia lub wydruku potwierdzenia. Wystawianie dokumentu działa jak dziś (nie dzieje się samo).

### 6.5. Klienci, Ustawienia, logowanie, wydruki

Układ bez zmian, nowy styl. Kartki A4 bez zmian poza nową sekcją notatek.

## 7. Styl [P]

Jasne tło, białe karty, dużo odstępów, mniej ramek, jeden niebieski akcent tylko dla głównej akcji i bieżącego etapu. Stałe kolory statusów: szary (przyjęte i zamknięte), niebieski (praca), bursztynowy (czekanie), zielony (do odbioru), czerwony (po terminie). Jeden główny przycisk na ekran. Kolory jako tokeny w `globals.css`.

## 8. Notatki

**Zachowanie [W]:** pole pod stoperem; Enter dodaje punkt; punkty tworzą jedną notatkę; **osobna notatka dla każdej czynności stopera**; przy wydruku wybiera się, które notatki dostaje klient.

**Szczegóły [P]:**

- Notatka należy do pary zlecenie i czynność. Nie wymaga uruchomionego stopera. Czynność wybrana przy stoperze wyznacza notatkę.
- Punkt: 1–300 znaków. Pusty Enter nic nie robi; Enter podczas wpisywania znaków złożonych nie zapisuje. Przy błędzie tekst zostaje w polu. Ponowione wysłanie nie dubluje punktu.
- ✕ wycofuje punkt po potwierdzeniu; punkt zostaje w historii. Edycji nie ma.
- Widoczna informacja: nie wpisywać haseł, PIN-ów ani kodów.
- Zlecenie zamknięte: tylko odczyt.
- „Zakończ krok” wstawia punkty tej czynności do pola notatki dziennika jako edytowalną propozycję. Reguły D23 bez zmian.

**Dane:** nowa tabela punktów (zlecenie, czynność `work_activity`, treść, czas z bazy, konto, wycofanie: czas i konto), RLS, zapis i wycofanie tylko funkcjami w bazie, ślad w audycie bez możliwości fizycznego usunięcia.

**Wydruk:**

- Wybór notatek jest w formularzu wydania lub zwrotu i przy nowej wersji dokumentu wydania, obok obecnego wyboru D24 (kroki, notatki z dziennika, czas, ustalenia, rekomendacje), z podglądem treści.
- Domyślnie nic. Zaznacza się całą notatkę czynności.
- Dokument przechowuje kopię treści i identyfikatory wybranych punktów; ponowny wydruk korzysta z kopii.
- W nowej wersji notatka jest zaznaczona z góry tylko, gdy jej punkty się nie zmieniły; inaczej jest odznaczona z informacją o zmianie.
- Niewybrane punkty nie trafiają do danych dokumentu.
- Nazwiska nie są drukowane.
- **Przed wydaniem nie ma osobnego wydruku z notatkami.** W makiecie przycisk „Wydruk dla klienta” był widoczny w trakcie naprawy; nowy rodzaj dokumentu to osobna decyzja.

## 9. Etapy

| Etap | Zakres | Migracja | Gotowe, gdy |
|---|---|---|---|
| U1 | styl, menu, przekierowania, Dziś, Zlecenia | nie | testy nawigacji i filtrów, przegląd 1280 i 375 px |
| U2 | ekran zlecenia | nie | wszystkie przejścia statusów, wpisy, stoper, kontrola, wydanie w E2E |
| U3 | przyjęcie w krokach | nie | pełne przyjęcie każdego typu urządzenia w E2E |
| U4 | notatki i wybór na wydruk, w ramach E2 rozszerzenia | tak | testy bazy, RLS, kopii dokumentu i E2E |

- U1–U3 po P0.14, przed E1a **[P]**; E4, E7 i E8 budują potem na nowym układzie.
- U4 zachowuje kolejność D39 (po E1a i E1b) **[P]**. Przyspieszenie notatek wymaga osobnej decyzji.
- Przed migracją w chmurze: sprawdzona kopia z odtworzeniem (D39). Kopii chmury obecnie nie ma.
- Paleta akcji pod Ctrl/Cmd+K i dodatkowe skróty: po U3, osobny mały etap **[P]**.

## 10. Testy

- Przed zmianą każdego ekranu spis obecnych funkcji z istniejących E2E; po zmianie te same zachowania przechodzą (zmieniają się selektory i kroki).
- Nowe: tabela z 6.3 dla każdego statusu, przekierowania, powrót do widoku, kroki przyjęcia, dostępność z klawiatury, układ 375 px.
- U4: Enter i ponowienie, wycofanie, zamknięte zlecenie, anonim i konto bez roli, brak niewybranych punktów w kopii dokumentu, niezmienność wydanej kopii.
- Testu nieuruchomionego nie oznacza się jako zaliczonego.

## 11. Odstępstwa od rozszerzenia (zatwierdzenie dokumentu je obejmuje)

1. Specyfikacja, rozdz. 4: notatek wewnętrznych nie kopiuje się do dokumentu wydania. Tu każdy punkt jest wewnętrzny, a **zaznaczenie notatki przy wydruku jest świadomym oznaczeniem jej kopii jako informacji dla klienta**. Punkt źródłowy zostaje wewnętrzny.
2. Edycja treści przed publikacją, publiczne komunikaty i ich historia zostają w pozostałej części E2.
3. Notatki dzielą się według czynności stopera; model `order_notes` w E2 musi to uwzględnić.

## 12. Zostaje wykonawcy

Podział na komponenty, nazwy tabeli i funkcji, sposób przekierowań, szczegóły odstępów i typografii, ikony, sposób zapamiętania widoku przy powrocie.

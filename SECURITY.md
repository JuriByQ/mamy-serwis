# Bezpieczeństwo

Stan po E1a–E9 (w `main` i w chmurze). Opisuje to, co istnieje.

## Dostęp

| Warstwa | Zabezpieczenie |
|---|---|
| `src/proxy.ts` | każde żądanie poza `/logowanie` i plikami statycznymi wymaga użytkownika potwierdzonego przez serwer Auth (`getUser`) z rolą admina lub pracownika |
| `src/app/(app)/layout.tsx` | ponowna kontrola `requireStaff()`; menu bez Ustawień dla pracownika |
| Akcja logowania | konto bez roli (`admin` lub `employee`) jest od razu wylogowywane |
| Rola | wyłącznie `app_metadata.role` równe `admin` lub `employee`; `user_metadata` i inne wartości są ignorowane |
| Rejestracja | publiczna (decyzja właściciela 2026-12-06): konto bez roli niczego nie widzi (RLS), logowanie od razu je wylogowuje; rolę `employee` nadaje wyłącznie administrator funkcją `assign_employee_account` (tylko konto z potwierdzonym adresem). Logowanie anonimowe wyłączone |
| Hasła | minimum 12 znaków (lokalna konfiguracja) |

Każdy odczyt danych i akcja serwerowa woła `requireStaff()`; strony i akcje tylko dla admina (Ustawienia, pracownicy, usługi, powiązanie kont) wołają `requireAdmin()`. Właściwą barierą dla danych jest RLS.

## Role (E1b, D33, D34)

- Pracownik: przegląda i przyjmuje zlecenia, edytuje klientów, zmienia statusy, przypisuje techników, wystawia dokumenty, zapisuje diagnostykę, prace, kontrolę i czas. Nie czyta pełnego audytu (`audit_logs`) ani historii danych klienta (`customer_history`), nie zapisuje `employees` i `service_catalog`, nie wiąże kont.
- Wykonawca (D34): `employees.user_id` wiąże konto z profilem pracownika. Pracownik zapisuje diagnostykę, pracę, kontrolę i stoper tylko jako własny aktywny profil (`private.require_performer`); admin jako dowolny. Pomiaru stopera innej osoby pracownik nie pauzuje, nie kończy i nie odrzuca. Wydanie sprzętu jest poza D34 (uzupełnienie go nie wymienia), ale interfejs też podsuwa pracownikowi tylko jego profil.
- Notatki serwisu (U4/E2a): punkty (`order_note_points`) czytają i dopisują zalogowani pracownicy i admin, tylko funkcjami `add_note_point` i `withdraw_note_point`; bez edycji i kasowania (wycofanie jest jednorazowe, z audytem). Punkty są wewnętrzne. Notatka trafia do kopii dokumentu wydania lub zwrotu wyłącznie po zaznaczeniu całej notatki czynności; to świadome oznaczenie jej treści jako informacji dla klienta (odstępstwo 11.1 projektu UX). Niewybrane i wycofane punkty oraz nazwiska autorów nie trafiają do danych dokumentu; nieaktualny wybór kończy się odmową (SD002). Pole ostrzega, żeby nie wpisywać haseł, PIN-ów ani kodów.
- Wydanie sprzętu (D34): `release_order` wymaga, by pracownik wydawał jako własny profil, tak jak diagnoza, praca, kontrola i stoper; admin może wskazać dowolną osobę. Do tej poprawki pilnował tego tylko interfejs.
- Statystyki (E8): funkcje `stats_orders` i `stats_technicians` działają z uprawnieniami wywołującego (`security invoker`), więc obowiązują te same zasady odczytu co zlecenia i dziennik. Wykonuje je tylko rola `authenticated` (anonim dostaje `42501`, konto bez roli widzi puste wyniki). Statystyki widzi każdy pracownik (decyzja właściciela); usunięte zlecenia nie wchodzą do liczb.
- Sesje pracy (E6): jeden trwający odcinek na pracownika pilnuje unikalny indeks w bazie, nie interfejs (`SD007` wskazuje numer zlecenia, bez danych osobowych). Odcinki zmienia tylko funkcja pauzy i zakończenia (tylko zamknięcie). Czas wpisany ręcznie albo zmieniony względem pomiaru wymaga uzasadnienia (`SD002`), a zmiana minut w korekcie zapisuje zdarzenie `time_corrected`. Zdarzenia audytu timera: `timer_started`, `timer_resumed`, `timer_paused`, `timer_finished`, `timer_discarded`.
- SLA (E5): pauzy powstają w bazie z wpisów historii statusów (wyzwalacz `security definer`), nie z interfejsu; tabela pauz jest tylko do odczytu dla ról API i nie da się jej zmienić poza zamknięciem pauzy. Limity SLA czyta każdy pracownik, zmienia tylko admin (`set_sla_limit`, `42501` dla reszty). Zdarzenia audytu: `sla_paused`, `sla_resumed`, `sla_limit_changed`.
- Usuwanie logiczne (E4, D38): `delete_order` i `restore_order` tylko dla admina (`42501` dla reszty), powód obowiązkowy, trwający pomiar czasu blokuje. Pracownik nie widzi usuniętych zleceń (polityka odczytu `service_orders`), admin widzi je w widoku „Usunięte”. Usunięte zlecenie jest zamrożone w bazie: jego wiersz i nowe wpisy podrzędne odrzuca wyzwalacz (`SD006`), więc ochrona nie zależy od interfejsu. Fizyczne `DELETE` i `TRUNCATE` są zablokowane, powody usunięć zostają w `order_deletions`. Edycję terminu, priorytetu (`update_order_details`, tylko otwarte zlecenia) i urządzenia (`update_device`) mają pracownik i admin; stare wartości tekstów wolnych (opis usterki, uwagi, numer seryjny) nie trafiają do audytu, który zapisuje tylko nazwy zmienionych pól.
- Szablony (E3): `templates` czyta i zapisuje (funkcjami `save_template`, `set_template_active`) każdy pracownik i admin, to jedyny wyjątek od „Ustawienia tylko dla admina”; pracownicy, konta i usługi zostają tylko dla admina (sprawdza strona i `requireAdmin()`). Szablon wstawia kopię tekstu do pola i nigdy niczego nie publikuje. Pola widoczne dla klienta (komunikat dla klienta i jego poprawka) oferują wyłącznie szablony o widoczności „dla klienta”; widoczność zmienia się tylko świadomie, w edycji szablonu, a baza pilnuje zgodności z kategorią. Wyłączanie zamiast usuwania, treść poza audytem.
- Komunikaty dla klienta (E2b, D36/D37): `order_customer_messages` to wersjonowane teksty zlecenia (szkic → publikacja → wycofanie), zapis tylko funkcjami `add_/publish_/withdraw_customer_message` dla pracowników i admina, bez edycji i kasowania, treść poza audytem. Klient widzi tylko to, co opublikowano i wybrano na wydruku wydania lub zwrotu; niewybrane, szkice i wycofane nie trafiają do kopii dokumentu. Powód zwrotu dla klienta (`order_releases.customer_reason`) jest osobny od wewnętrznej notatki statusu, która nie trafia już na dokument; baza go nie wymaga, wymaga go formularz zwrotu.
- Pracownik bez powiązanego profilu pracuje na zleceniach, ale nie zapisze niczego „jako on sam”; zlecenie pokazuje komunikat.
- Zakładanie kont: właściciel tworzy konto w Supabase Auth i ustawia `app_metadata.role` na `employee` (konsola Supabase, nie aplikacja). Potem admin w Ustawieniach → Pracownicy wpisuje adres konta przy profilu (`link_employee_account`). Odebranie roli działa do wygaśnięcia tokenu; konto można też zablokować w Supabase Auth.
- Na karcie klienta „Historia zmian” (z audytu) widzi tylko admin.

## Dane (P0.4)

- RLS na wszystkich 18 tabelach; `anon` nie ma żadnych uprawnień do tabel ani funkcji aplikacji.
- Macierz dostępu i funkcje: `DATABASE_SCHEMA.md`.
- Historia, audyt, diagnostyka, prace i dokumenty: `update`, `delete` i `truncate` blokują wyzwalacze, także dla właściciela bazy i `service_role`.
- Niezmienny audyt zapisuje nazwy zmienionych kolumn, a wartości tylko dla jawnej listy kolumn nieosobowych (D35). Dane klienta, nazwiska pracowników, numery seryjne urządzeń, uwagi, opisy i uzasadnienia nie trafiają tam jako wartości. Nazwy części i modele urządzeń są na liście, więc nie wolno w nich wpisywać danych osobowych.
- Stare i nowe wartości danych klienta są w `customer_history` (odczyt: admin). Admin anonimizuje klienta funkcją `anonymize_customer` (D17, przycisk na karcie klienta): kasuje dane osobowe z karty, historii, migawek dokumentów i imienia odbierającego; wymaga powodu i braku otwartych zleceń, jest nieodwracalna i trafia do audytu (`customer_anonymized`). Wolne teksty (opisy usterek, notatki, komunikaty, uwagi) zostają i trzeba je przejrzeć osobno. Okres przechowywania nie jest ustalony (decyzja właściciela). Na karcie klienta nadal widać datę i nazwy zmienionych pól (D26).
- Czyszczenie (`truncate`) historii przypisań blokuje wyzwalacz, tak jak pozostałych tabel historii (P0.13).
- Nieudane zapisy trafiają do logów serwera jako nazwa operacji i kod błędu (`src/lib/log-error.ts`). Treść komunikatu bazy, dane klientów i sekrety nie są wypisywane.
- Technika nie można zmienić w zleceniu zakończonym, anulowanym ani nieopłacalnym (D27); sprawdza to baza.
- `private.consistency_problems` (kontrola spójności) czyta tylko właściciel bazy; role aplikacji nie mają do niej dostępu.
- Brak pola na hasła, PIN-y i kody blokady. Pól opisowych (`notes`, `fault_description`) baza nie filtruje, więc nie wolno ich tam wpisywać.

- Zlecenia i przypisania zapisują tylko funkcje `security definer`; sprawdzone, że `anon`, konto bez roli i konto z rolą w `user_metadata` dostają `42501`.
- Status zmienia wyłącznie `change_order_status`; bezpośredni `update` przez Data API dostaje `42501`, także dla administratora. Widok i wyszukiwarka działają z prawami pytającego, więc obowiązuje RLS.
- Kontrolę jakości, wydanie i dokumenty zapisują tylko funkcje `security definer` (P0.10). Funkcji tworzącej zlecenie bez dokumentu i funkcji kopii danych nie da się wywołać z API.
- Raporty diagnostyczne zapisuje tylko `record_diagnostic` (`security definer`, kontrola roli, tylko otwarte zlecenie).
- Wpisy dziennika pracy zapisuje tylko `record_work_log` (te same zasady). Na wydruk wydania trafia tylko to, co zaznaczono (D24): niezaznaczonych notatek, czasu i diagnozy nie ma w kopii dokumentu, a wybór sprawdza baza (wpis i raport muszą należeć do zlecenia i być aktualne).
- Pomiary czasu zapisują tylko `start_timer`, `pause_timer`, `finish_timer` i `discard_timer` (`security definer`, kontrola roli, tylko otwarte zlecenie). Czas liczy baza; zakończonego pomiaru nie można zmienić ani usunąć.
- Dokument przechowuje kopię danych klienta z chwili wystawienia i nie można go zmienić ani usunąć. Ma to znaczenie przy anonimizacji (D17).

### Ograniczenia

- RLS czyta rolę z tokenu. Odebranie roli działa na bezpośrednie zapytania do Data API dopiero po wygaśnięciu tokenu (lokalnie do 1 godziny). Sama aplikacja pyta serwer Auth (`getUser`) i reaguje od razu.
- `service_role` omija RLS i ma pełne prawa do tabel; aplikacja go nie używa.
- Właściciel bazy może wyłączyć wyzwalacze. Niezmienność chroni przed aplikacją i pomyłką, nie przed kimś z hasłem do bazy.

## Chmura (projekt Development `mamy-serwis`), stan z 2026-12-06

- Wszystkie 25 migracji zastosowane (po zweryfikowanej kopii i zgodzie właściciela); 26 tabel z RLS, `anon` bez uprawnień do tabel i funkcji aplikacji (kontrola `scripts/cloud-db-check.sql`; strażnik `structure-security.test.sql` pilnuje tego w testach).
- Wyłączone: logowania anonimowe, ręczne łączenie kont. Rejestracja nowych kont jest włączona (ryzyko: spam kont bez roli, ograniczony limitami Auth i wymogiem potwierdzenia e-maila, który jest włączony). Rola z tokenu działa od następnego logowania. Minimalna długość hasła: 12. Adres aplikacji (Site URL): `https://mamy-serwis.vercel.app`.
- Security Advisor (stan z 2026-12-05, przed E1–E9): 0 błędów, 13 ostrzeżeń: „zalogowany może wywołać funkcję `security definer`” dla funkcji zapisu oraz wyłączona ochrona przed hasłami z wycieków. Ostrzeżenia o funkcjach są zamierzone: każda sprawdza w środku `auth.uid()` i rolę. Nowe funkcje E1–E9 mają tę samą budowę; po następnej zmianie warto ponowić przegląd Advisora.
- Ochrona przed hasłami z wycieków wymaga planu Pro: niewłączona.
- Konta: założone przez właściciela; hasła nie znamy. Hasło bazy projektu zostało zresetowane przez właściciela 2026-12-06; aplikacja używa kluczy API, nie tego hasła.

## Sekrety

- `.env*` (poza `.env.example`) i `tests/fixtures/*.local.json` są ignorowane przez git.
- Klucz serwisowy czyta tylko `scripts/local-test-users.mjs`, z `supabase status`, i odmawia pracy z adresem innym niż lokalny. Nie ma go w `src/`.
- Repozytorium GitHub jest **publiczne** (decyzja właściciela z 2026-12-05). Nigdy nie wolno do niego trafić sekretom ani danym klientów, także w testach i zrzutach ekranu.

## Kopie bazy (P0.14)

- Kopia zawiera dane osobowe i skróty haseł. `scripts/cloud-backup.sh` zapisuje ją w `~/ServiceDesk-kopie/` z prawami tylko dla właściciela konta komputera, bez dodatkowego szyfrowania; dysk powinien być szyfrowany (FileVault). Czas przechowywania kopii: do ustalenia z D17.
- Hasło bazy wpisuje właściciel w terminalu; nie trafia do plików ani na ekran. Kopia nie zawiera sesji ani jednorazowych tokenów.
- Odtwarzanie wymaga najpierw `scripts/db-restore-prepare.sql`; bez niego `anon` dostałby prawa do tabel i funkcji.
- `scripts/db-restore-check.sh` odtwarza tylko do jednorazowej lokalnej bazy i nie przyjmuje adresu docelowego.
- CI działa na publicznym repozytorium: tylko tymczasowa baza i losowe konta testowe, bez sekretów projektu.

## Jeszcze niezrobione

- Okres przechowywania danych (D17): okres ustalony przez właściciela: 1 rok (365 dni). Mechanizm anonimizacji jest ręczny (admin), bez automatu po upływie okresu.
- Treść warunków przyjęcia (D8): od właściciela, najlepiej po konsultacji prawnej.
- Osobny projekt produkcyjny Supabase (D40): po odbiorze na Development.
- Dane wpisane w polach wolnego tekstu nie są automatycznie czyszczone przy anonimizacji.
- MFA: do rozważenia przed produkcją.
- Lokalny Supabase nasłuchuje na wszystkich interfejsach i używa domyślnych kluczy deweloperskich; nie trzymać w nim prawdziwych danych.

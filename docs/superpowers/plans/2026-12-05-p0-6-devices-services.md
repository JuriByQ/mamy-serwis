# P0.6 Urządzenia i usługi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** model i formularz urządzenia dla czterech typów, katalog usług z aktywacją, wiele usług z opisami oraz lista części z cenami dla składania komputera.
**Spec:** `SERVICEDESK_ROADMAP.md` (rozdz. 7, 8, P0.6). Zatwierdzone 2026-12-05: D14, D15, D19 (składanie komputera, lista części z cenami).

## Global Constraints

- `data_policy` wymagane dla każdego typu, bez wartości domyślnej (D1). Żadnego pola na hasło, PIN, kod.
- Pozostałe pola urządzenia opcjonalne; specyfikacja nie narzuca wymaganych.
- D14: kody i etykiety w `src/modules/devices/options.ts`; baza odrzuca kod spoza listy danego typu.
- Usługi startowe (kod, nazwa): `repair` Naprawa, `upgrade` Upgrade / modernizacja, `data_recovery` Odzyskiwanie danych, `pc_build` Składanie komputera.
- `pc_build` tylko dla komputera stacjonarnego; części tylko razem z `pc_build`.
- Część: rodzaj, nazwa i model, ilość 1–999, numer seryjny (opcjonalny), kto dostarczył (`client`, `shop`), cena za sztukę w zł (opcjonalna, 2 miejsca po przecinku). Suma bez cen pustych.
- Zlecenia jeszcze nie są zapisywane: `/zlecenia/nowe` tylko sprawdza dane (zapis to P0.7, P0.8).

## Review Focus

- Zmiana typu urządzenia nie może przenieść pól poprzedniego typu.
- Cena „1 234,50” i „1234.5” to 1234.50; „12,345” i ujemna są odrzucane.
- Suma liczona w groszach, bez błędów zaokrągleń.
- Błąd walidacji nie czyści formularza.
- Dezaktywowanej usługi nie da się dodać do zlecenia.

## Task 1: Schematy (`src/modules/devices/`, `src/modules/intake/`)

`deviceSchema`, `partSchema`, `intakeSchema`, `partsTotalGrosze(parts)`. Testy: `tests/unit/intake.test.ts`, `tests/integration/devices.test.ts` (wynik schematu każdego typu zapisany i odczytany z bazy w wycofanej transakcji).

## Task 2: Migracja

Kolumny checklisty i akcesoriów w `devices`, `order_parts`, cztery usługi, blokada nieaktywnej usługi. Testy: `supabase/tests/devices.test.sql`.

## Task 3: Formularz i katalog

`/zlecenia/nowe`, sekcja „Usługi” w `/ustawienia`. Testy: `e2e/intake.spec.ts`.

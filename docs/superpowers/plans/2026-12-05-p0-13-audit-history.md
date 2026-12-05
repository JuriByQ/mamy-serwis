# P0.13 Audyt i historia

**Spec:** `SERVICEDESK_ROADMAP.md`, P0.13; projekt zaakceptowany przez właściciela 2026-12-05.

## Decyzje właściciela

- **D26:** wariant A. Zakładka „Historia” to jedna oś czasu z istniejących danych; na karcie klienta lista zmian (data i nazwy pól). Bez przechowywania starych wartości i bez ekranu surowego audytu.
- **D27:** w zleceniu zakończonym, anulowanym i nieopłacalnym nie zmienia się technika.

## Zadania

1. Baza (migracja `audit_history`): blokada `truncate` na `order_assignments`; D27 w `assign_technician` (`SD002`); widok `private.consistency_problems` (tylko dla właściciela bazy). Test: `supabase/tests/audit-history.test.sql`: każda operacja zapisu zostawia audyt, historii nie da się nadpisać, D27, widok wykrywa rozjazdy.
2. `src/modules/orders/timeline.ts` (czysta funkcja `timeline(order)`), `history.tsx`; ukrycie formularza technika w zamkniętym zleceniu; `src/modules/customers/changes.ts` i lista na karcie klienta. Testy: `tests/unit/history.test.ts`, `e2e/history.spec.ts`.
3. `src/lib/log-error.ts`: `logError(operation, error)` wypisuje tylko nazwę operacji i kod; użycie w każdej akcji zapisu. Test: `tests/unit/log-error.test.ts`.
4. Pełne sprawdzenia, czysta baza, wygląd, dokumentacja.

## Na co uważać

- Zdarzenia z jednej transakcji mają różne zegary (`now()` i `clock_timestamp()`): kolejność liczona do sekundy, potem według rodzaju.
- Zmiana technika to jedno zdarzenie, nie „zdjęty” i „przypisany”.
- Zapis klienta bez zmian w polach nie tworzy pustej pozycji na liście zmian.
- Log błędu nie może zawierać treści komunikatu bazy (bywa w nim np. telefon).

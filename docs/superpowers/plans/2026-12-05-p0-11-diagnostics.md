# P0.11 Diagnostyka

**Spec:** `SERVICEDESK_ROADMAP.md` rozdz. 9 (przejścia), 10 (diagnostyka), 12 (zakładki), P0.11; T19, T20.

## Decyzje właściciela (2026-12-05)
- D21: w raporcie obowiązkowe są tylko technik i wynik; objawy, testy, ustalenia i rekomendacje opcjonalne.
- D22: raport można dodać w każdym otwartym statusie (nie po `completed`, `cancelled`, `uneconomical`).

## Zadania
1. Baza: `record_diagnostic` (security definer); tabela, wyzwalacze D3, audyt i niezmienność już są.
2. Zakładka „Diagnostyka” na zleceniu (lista i formularz), ekran `/diagnostyka`.
3. Przejście `diagnostics → quality_check` oferowane, gdy ostatni raport to `no_fault_found`.

## Założenie techniczne
Korektę (`corrects_id`) można zrobić tylko dla ostatniego raportu zlecenia, żeby „ostatni wynik” był jednoznaczny. Starsze uzupełnia się nowym raportem.

## Review Focus
- Zapis nowego raportu nie zmienia poprzedniego (T20).
- Raport nie zmienia statusu zlecenia.
- Zamknięte zlecenie, nieaktywny technik, cudza lub nieaktualna korekta: odrzucone.
- Po nowszym raporcie z usterką znika skrót do kontroli jakości.
- Puste pola opisowe nie pokazują pustych wierszy.

# U4: notatki pod stoperem i wybór na wydruk — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Punkty notatki dopisywane Enterem, osobno dla każdej czynności, i świadomy wybór, które notatki dostaje klient na wydruku wydania lub zwrotu.

**Architecture:** Nowa niezmienna tabela punktów zapisywana tylko funkcjami w bazie; wybór na wydruk rozszerza istniejące `private.print_selection`, które kopiuje treść do `documents.snapshot`. Interfejs dokłada notatkę do stopera, „Przebiegu” i `PrintPicker`.

**Tech Stack:** Supabase (PostgreSQL, RLS, pgTAP), Next.js 16.5, React 19, Zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-przebudowa-ux-design.md` (rozdziały 8, 10, 11). Wygląd: `specs/makiety/uklad-a.html` (notatka pod stoperem, okno wyboru).

**Kiedy zacząć:** po U3 oraz po E1a i E1b rozszerzenia (D39). To część E2; model `order_notes` w pozostałej części E2 ma przyjąć podział według czynności.

**Sprawdzenie na wejściu:** przeczytać migracje E1a i E1b. Uprawnienie do dopisywania i wycofywania punktów to ten sam predykat, którego po E1b używa `record_work_log`; odczyt — ten sam co `work_logs`. Jeśli E1b rozróżnia tu role inaczej niż dla dziennika, zapytać właściciela. Jeśli `print_selection`, `issue_document` lub audyt zmieniły się w E1a/E1b, redefiniować ich najnowszą wersję.

## Global Constraints

- Tylko nowe migracje (`supabase migration new …`); istniejących nie edytować.
- Punkt: 1–300 znaków po obcięciu spacji. Bez edycji i fizycznego usuwania. Wycofanie po potwierdzeniu.
- Zlecenie zamknięte (`completed`, `cancelled`, `uneconomical`): tylko odczyt.
- Na wydruk domyślnie nic; zaznacza się całą notatkę czynności; niewybrane punkty nie trafiają do danych dokumentu; nazwiska nie są drukowane; bez osobnego wydruku przed wydaniem.
- Widoczne zdanie: „Nie wpisuj haseł, PIN-ów ani kodów.”
- Migracja w chmurze dopiero po sprawdzonej kopii z odtworzeniem i za zgodą właściciela. Dziś kopii chmury nie ma.
- Testy z danymi zmyślonymi; testu nieuruchomionego nie oznacza się jako zaliczonego.

## Review Focus

- Ktoś dopisuje lub wycofuje punkt, gdy formularz wydania jest otwarty: dokument nie powstaje, komunikat każe odświeżyć (zadanie 2).
- Wiele punktów daje przy „Zakończ krok” tekst dłuższy niż 4000 znaków: nic nie jest obcinane po cichu, widać błąd i można skrócić (zadanie 3).
- Sieć pada po Enterze, użytkownik naciska ponownie: jeden punkt (zadania 1, 3).
- Dwa szybkie Entery z różną treścią: oba punkty, we właściwej kolejności (zadanie 3).
- Długa notatka na A4: kolejne strony, nic nie ginie (zadanie 5).

---

## Struktura plików

| Plik | Odpowiedzialność |
|---|---|
| `supabase/migrations/<czas>_order_note_points.sql` | tabela, RLS, funkcje |
| `supabase/migrations/<czas>_note_print.sql` | wybór notatek do kopii |
| `supabase/tests/note-points.test.sql` | testy bazy |
| `src/modules/notes/{points.ts,actions.ts,note-box.tsx}` | reguły, akcje, pole pod stoperem |
| `src/modules/documents/{print.ts,print-picker.tsx,describe.ts}` | wybór i wydruk |
| `src/modules/orders/{queries.ts,timeline.ts,feed.ts}` | odczyt i „Przebieg” |
| `e2e/notes.spec.ts` | przejście całości |

---

### Task 1: Punkty w bazie

**Files:** Create: migracja `order_note_points`, `supabase/tests/note-points.test.sql` · Test: także `supabase/tests/security.test.sql` i `tests/integration/data-api.test.ts` (nowa tabela i funkcje)

**Interfaces — Produces:**
- `public.order_note_points(id uuid pk, order_id uuid not null → service_orders on delete restrict, activity public.work_activity not null, body text not null check (body = btrim(body) and char_length(body) between 1 and 300), request_key uuid not null unique, created_at timestamptz not null default clock_timestamp(), actor_id uuid not null default auth.uid() → auth.users, withdrawn_at timestamptz, withdrawn_by uuid → auth.users)`; `withdrawn_at` i `withdrawn_by` są oba puste albo oba ustawione.
- `public.add_note_point(p_order_id uuid, p_activity public.work_activity, p_body text, p_key uuid) returns uuid`
- `public.withdraw_note_point(p_point_id uuid) returns void`
- Błędy: `42501` brak uprawnień; `SD002` zlecenie zamknięte lub nieznane, zła długość, klucz użyty z inną treścią.

Ochrona jak w `work_timers`: wyzwalacz dopuszcza wyłącznie jednorazowe ustawienie wycofania, blokuje `delete` i `truncate`; wyzwalacz `write_audit`; RLS z polityką odczytu; `revoke` dla `anon`, zapis tylko funkcjami `security definer set search_path = ''`, które blokują wiersz zlecenia.

- [ ] **Step 1: pgTAP:** dopisanie zwraca id; ten sam klucz i treść → to samo id, jeden wiersz; ten sam klucz, inna treść → `SD002`; `'   '` i 301 znaków → `SD002`; 300 znaków przechodzi; zlecenie `cancelled` → dopisanie i wycofanie `SD002`; wycofanie ustawia oba pola, powtórne niczego nie zmienia; bezpośrednie `insert`, `update body`, `delete`, `truncate` odrzucone; anonim i konto bez roli → `42501` i zero wierszy; audyt ma wpis dla dopisania i wycofania.
- [ ] **Step 2:** `npm run test:db` → FAIL.
- [ ] **Step 3:** Napisać migrację.
- [ ] **Step 4:** `supabase db reset && npm run db:test-users && npm run test:db && npm run test:integration` → PASS (tylko lokalnie).
- [ ] **Step 5:** Commit `feat: store order note points (U4)`.

---

### Task 2: Notatki w kopii dokumentu

**Files:** Create: migracja `note_print` · Modify: `src/modules/documents/print.ts` · Test: `supabase/tests/note-points.test.sql`, `tests/unit/documents.test.ts`

**Interfaces — Produces:**

```ts
// print.ts
notes: z.array(z.object({ activity: activityEnum, points: z.array(z.guid()).min(1).max(500) })).max(8).default([])
```

`readPrint`: dla każdej wartości `print_notes` (kod czynności) `points` to wszystkie wartości `print_points:<czynność>`.

SQL: `create or replace function private.print_selection` dodaje `notes`: dla każdej pozycji zbiór `points` musi być równy zbiorowi niewycofanych punktów tej czynności w tym zleceniu, inaczej `SD002` „Notatka zmieniła się. Odśwież stronę.”; do kopii idzie `{"notes":[{"activity":…, "points":[treści w kolejności czasu]}]}`, a identyfikatory zostają w `print`. Czynność powtórzona → `SD002`.

- [ ] **Step 1: Testy.** Jednostkowe: `readPrint` bez notatek daje `notes: []`; z dwiema czynnościami — dwie pozycje. pgTAP: brak wyboru → kopia nie zawiera żadnej treści punktu (`snapshot::text`); wybór jednej czynności → są tylko jej treści; wycofany punkt nieobecny; zbiór nieaktualny (dopisany po odczycie) → `SD002`, nie powstaje dokument ani wydanie; cudzy punkt → `SD002`; po późniejszym wycofaniu stara kopia bez zmian; nowa wersja bez wyboru nie ma notatek; kopia nie zawiera nazwisk; zwrot anulowanego zlecenia przyjmuje notatki.
- [ ] **Step 2:** `npm run test -- documents && npm run test:db` → FAIL.
- [ ] **Step 3:** Zaimplementować.
- [ ] **Step 4:** Te same polecenia i `npm run test:integration` → PASS.
- [ ] **Step 5:** Commit `feat: copy selected notes into release documents (U4)`.

---

### Task 3: Pole notatki pod stoperem

**Files:** Create: `src/modules/notes/{points.ts,actions.ts,note-box.tsx}`, `tests/unit/notes.test.ts`, `e2e/notes.spec.ts` (dopisać do `testMatch`) · Modify: `orders/queries.ts`, `work-logs/stopwatch.tsx`

**Interfaces — Produces:**

```ts
export type NotePoint = { id: string; activity: Activity; body: string; created_at: string; withdrawn_at: string | null };
export const activePoints: (points: NotePoint[], activity: Activity) => NotePoint[]; // od najstarszego
export const noteDraft: (points: NotePoint[], activity: Activity) => string; // każdy punkt w wierszu "• …"
// actions.ts
export function addNotePoint(orderId: string, activity: string, body: string, key: string): Promise<FormResult>;
export function withdrawNotePoint(orderId: string, pointId: string): Promise<FormResult>;
```

`Order` dostaje `note_points: NotePoint[]`. `NoteBox` (nagłówek „Notatka: <czynność>”, lista z „✕” i potwierdzeniem „Tak, wycofaj”, pole „Dodaj punkt do notatki”, `maxLength` 300, placeholder „Napisz i naciśnij Enter”, zdanie o hasłach i „Wewnętrzna. Na wydruk trafia tylko to, co zaznaczysz.”) pokazuje czynność wybraną w stoperze. `Finish` dostaje `draft: string` jako edytowalną wartość początkową „Notatka”. Poniżej `md`: zwinięta do wiersza „Notatka: <czynność> (N)”.

- [ ] **Step 1: Testy.** Jednostkowe: `activePoints` pomija wycofane i inne czynności; `noteDraft` bez punktów to `""`. E2E: Enter dodaje punkt bez uruchamiania stopera; pusty Enter nic; po zmianie czynności lista jest inna, po powrocie ta sama; dwa szybkie Entery dają dwa punkty w kolejności; przy błędzie sieci (`page.route` przerywa żądanie) tekst zostaje w polu, a po przywróceniu i Enterze jest dokładnie jeden punkt; Enter z `isComposing` nie zapisuje; wycofanie po potwierdzeniu; „Zakończ krok” ma punkty w polu „Notatka”; przy tekście ponad 4000 znaków pokazuje „Maksymalnie 4000 znaków.” i zachowuje pole.
- [ ] **Step 2:** `npm run test -- notes && npm run build && npm run e2e -- notes` → FAIL.
- [ ] **Step 3:** Zaimplementować. Klucz żądania powstaje dla treści i zmienia się dopiero po udanym zapisie albo zmianie tekstu; wysyłki idą kolejno.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run test && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: add notes under the stopwatch (U4)`.

---

### Task 4: Notatki w „Przebiegu”

**Files:** Modify: `orders/{timeline.ts,feed.ts,feed.tsx}` · Test: `tests/unit/feed.test.ts`, `e2e/notes.spec.ts`

**Interfaces:** `EventKind` + `"note"`; `FEED_FILTERS.notatki = "Notatki"` (przed „Zmiany”). Jedno zdarzenie „Notatka: <czynność>” na czynność, w chwili ostatniego aktywnego punktu, ze szczegółami = aktywne punkty; każde wycofanie to osobne zdarzenie „Wycofano punkt notatki: <czynność>” z treścią.

- [ ] **Step 1: Testy** powyższych reguł (dwie czynności, jedno wycofanie) i E2E: filtr „Notatki”; zamknięte zlecenie pokazuje notatki, bez pola i „✕”.
- [ ] **Step 2:** Uruchomić → FAIL. **Step 3:** Zaimplementować. **Step 4:** `npm run test && npm run build && npm run e2e -- notes` → PASS.
- [ ] **Step 5:** Commit `feat: show notes in the order feed (U4)`.

---

### Task 5: Wybór i podgląd na wydruku

**Files:** Modify: `documents/{print-picker.tsx,release-forms.tsx,describe.ts,sheet.tsx}`, `orders/{order-side.tsx,entry-panel.tsx}` · Test: `tests/unit/documents.test.ts`, `e2e/notes.spec.ts`

**Interfaces:**
- `PrintPicker` dostaje `points: NotePoint[]`; dla każdej czynności z aktywnymi punktami pole `print_notes` z pełną listą i ukryte `print_points:<czynność>` (tylko gdy zaznaczona). Przy `previous` zaznaczona z góry tylko, gdy zbiór identyfikatorów równy; inaczej odznaczona z „Notatka zmieniła się od poprzedniej wersji.”. Obok (poniżej na telefonie) podgląd „Notatki na wydruku” z wybraną treścią albo „Nie wybrano żadnej notatki.”.
- `Snapshot.notes?: { activity: Activity; points: string[] }[]`; `describeDocument` dodaje sekcję „Notatki serwisu” po „Wykonane prace”, wiersz na czynność, punkty w osobnych wierszach. Stare dokumenty bez pola wyglądają jak dotąd.

- [ ] **Step 1: Testy.** Jednostkowe: sekcja jest tylko przy niepustych notatkach. `sameNote`: te same identyfikatory w innej kolejności → prawda; jeden więcej, jeden mniej, brak poprzedniego wyboru → fałsz (po wydaniu zlecenie jest zamknięte, więc zmieniony zbiór da się sprawdzić tylko jednostkowo). E2E: wydanie z jedną z dwóch notatek — dokument ma jej treść, nie ma drugiej; nowa wersja ma ją zaznaczoną z góry; zwrot anulowanego zlecenia z notatką; 40 punktów po 300 znaków → PDF ma co najmniej 2 strony i zawiera pierwszy i ostatni punkt.
- [ ] **Step 2:** Uruchomić → FAIL.
- [ ] **Step 3:** Zaimplementować; `sameNote(previous: readonly string[], current: readonly string[]): boolean` w `notes/points.ts`.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run format:check && npm run test && npm run test:integration && npm run test:db && npm run build && npm run e2e && node scripts/check-bundle.mjs` → PASS.
- [ ] **Step 5:** Commit `feat: pick notes for release printout (U4)`.

---

### Task 6: Przegląd, bezpieczeństwo, dokumentacja

**Files:** Modify: `SECURITY.md`, `ARCHITECTURE.md`, `README.md`, `IMPLEMENTATION_LOG.md`, `TEST_REPORT.md`

- [ ] **Step 1:** Porównać z makietą przy 1280 i 375 px; obejrzeć wydruk A4.
- [ ] **Step 2:** W `SECURITY.md` opisać: kto czyta i zapisuje punkty, kiedy kopia staje się informacją dla klienta (odstępstwo 11.1), że niewybrane punkty nie trafiają do dokumentu.
- [ ] **Step 3:** Dokumentacja z faktycznymi wynikami; commit `docs: record U4 notes`. Push, pull request i migracja w chmurze — każde za osobną zgodą właściciela.

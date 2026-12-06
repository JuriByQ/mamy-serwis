# U3: przyjęcie w czterech krokach — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zamienić jednostronicowe przyjęcie w kroki Klient → Urządzenie → Usterka i usługi → Podsumowanie, ze wszystkimi obecnymi polami.

**Architecture:** Zostaje jeden `<form>` i te same akcje `checkIntake`/`createOrder`; kroki to panele ukrywane atrybutem `hidden`, więc dane nie znikają. Serwer dodaje do błędów numer kroku i nazwy pól. Bez migracji.

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind 4, Supabase, Zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-przebudowa-ux-design.md` (rozdziały 6.4, 7, 10). Wygląd: `specs/2026-12-06-nowy-ui-mapa.md` i `specs/makiety/uklad-a.html`, widok „Przyjęcie”.

**Kiedy zacząć:** po U2. Gałąź `feature/u3-przyjecie` od gałęzi z U2.

## Global Constraints

- Przed kodem przeczytać w `node_modules/next/dist/docs/` przewodnik o Server Functions i o `window.history.pushState` w App Router.
- Bez migracji i nowych zależności. Nazwy pól formularza, `intakeSchema`, `deviceSchema`, `detailsSchema` i ładunek `create_service_order` bez zmian.
- Zostają: zależność pól od typu, lista części tylko przy składaniu komputera stacjonarnego, ostrzeżenie o powtórzonym telefonie, klucz idempotencji, zdanie o niewpisywaniu haseł i PIN-ów.
- Walidacja serwera przed podsumowaniem. Dokument nie wystawia się sam.
- Przełączniki to prawdziwe pola `radio`/`checkbox` ze stylem pigułki, z widocznym fokusem, min. 44 px.
- Teksty po polsku; E2E po `npm run build`; testu nieuruchomionego nie oznacza się jako zaliczonego.

## Review Focus

- Enter w polu na krokach 1–3 przechodzi dalej i niczego nie zapisuje; w polu wielowierszowym robi nowy wiersz (zadanie 2).
- „Wstecz” przeglądarki na kroku 3 pokazuje krok 2 z danymi, a nie opuszcza przyjęcie (zadanie 2).
- Zmiana danych po obejrzeniu podsumowania: nie da się zapisać starego podsumowania (zadanie 2).
- Składanie komputera wybrane, potem typ zmieniony na laptop: zlecenie zapisuje się bez tej usługi i bez części (zadanie 4).
- Szybkie pisanie w wyszukiwarce klienta: wynik starszego zapytania nie nadpisuje nowszego (zadanie 3).

---

## Struktura plików

| Plik | Odpowiedzialność |
|---|---|
| `src/modules/intake/steps.ts` (nowy) | kroki, krok błędu, pola pod „Więcej” |
| `src/modules/intake/intake-form.tsx` | stan kroków i wysyłanie |
| `src/modules/intake/{step-device,step-service}.tsx`, `toggles.tsx` (nowe) | zawartość kroków 2 i 3 |
| `src/modules/intake/customer-picker.tsx` | krok 1 |
| `e2e/{intake.spec.ts,order-form.ts}` | testy i wspólne wypełnianie |

---

### Task 1: Krok i pola błędu

**Files:** Create: `src/modules/intake/steps.ts` · Modify: `intake/actions.ts` · Test: `tests/unit/intake-steps.test.ts`

**Interfaces — Produces:**

```ts
export const STEPS = ["Klient", "Urządzenie", "Usterka i usługi", "Podsumowanie"] as const;
export type Step = 1 | 2 | 3 | 4;
type Path = readonly PropertyKey[];
export function errorStep(input: { customer: boolean; intake: readonly Path[]; details: boolean }): 1 | 2 | 3;
export function errorFields(intake: readonly Path[]): string[]; // ["device","notes"] → "notes"; ["services"] → "services"
export const MORE_FIELDS = ["powers_on", "has_access_lock", "access_data_provided", "visual_condition", "notes"] as const;
// actions.ts
export type CheckState = { errors?: string[]; step?: 1 | 2 | 3; fields?: string[]; summary?: Section[]; duplicates?: CustomerChoice[]; duplicatePhone?: string };
```

Reguła: klient → 1; inaczej ścieżka zaczynająca się od `device` → 2; reszta (usługi, części, przyjęcie, niedostępna pozycja) → 3. Duplikat telefonu: `step: 1`.

- [ ] **Step 1: Testy:** `errorStep({customer:true, intake:[["services"]], details:true}) === 1`; `errorStep({customer:false, intake:[["services"],["device","type"]], details:false}) === 2`; `errorStep({customer:false, intake:[["parts",0,"name"]], details:false}) === 3`; `errorFields([["device","visual_condition"]])` zawiera `visual_condition`.
- [ ] **Step 2:** `npm run test -- intake-steps` → FAIL.
- [ ] **Step 3:** Zaimplementować; `read()` zwraca `step` i `fields`, oba trafiają do `CheckState`.
- [ ] **Step 4:** `npm run test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat: map intake errors to steps (U3)`.

---

### Task 2: Szkielet kroków

**Files:** Modify: `intake/intake-form.tsx`, `e2e/{intake.spec.ts,order-form.ts}`

**Interfaces:**
- Consumes: `STEPS`, `CheckState.step`.
- Produces: pasek kroków (przyciski, `aria-current="step"`, styl jak pasek etapów z U2), panele 1–3 stale w drzewie, nagłówek `h2` panelu dostaje fokus po zmianie kroku; „Wstecz”, „Dalej” (kroki 1–2), „Przejdź do podsumowania” (krok 3; także po kliknięciu kroku 4 w pasku). Krok trzymany w `history.pushState({ krok })` i odtwarzany w `popstate`; adres bez zmian.
- `order-form.ts`: `fillOrder` przechodzi między krokami przyciskiem „Dalej”; nowe `goToStep(page, name: string)`; `saveOrder` bez zmian w nazwach „Przejdź do podsumowania”, „Podsumowanie przed zapisem”, „Zapisz zlecenie”. Testy wybierające usługi robią to po `goToStep(page, "Usterka i usługi")`.

- [ ] **Step 1: Testy E2E:** dane z kroku 1 i 2 są po przejściu 3 → 1 → 3; `Enter` w „Nazwisko” otwiera krok 2, w „Opis usterki” nie zmienia kroku; `page.goBack()` na kroku 3 daje krok 2 z zachowanym modelem; błąd (brak typu) po „Przejdź do podsumowania” otwiera krok 2 z alertem; po „Wróć do edycji” i zmianie usterki nie ma przycisku „Zapisz zlecenie” do ponownego sprawdzenia; nowe podsumowanie pokazuje nowy tekst.
- [ ] **Step 2:** `npm run build && npm run e2e -- intake` → FAIL.
- [ ] **Step 3:** Zaimplementować. `onSubmit`, `send()` i jeden klucz idempotencji zostają. Każde cofnięcie z podsumowania ustawia `editing`.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run test && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: split intake into steps (U3)`.

---

### Task 3: Krok „Klient”

**Files:** Modify: `intake/customer-picker.tsx`, `intake/actions.ts`, `e2e/{intake,customers}.spec.ts`, `e2e/order-form.ts`

**Interfaces:**
- Consumes: `countOrdersByCustomer` (z U2).
- Produces: `CustomerChoice` zyskuje `orders?: number`; jedno pole „Telefon, nazwisko lub e-mail”, szukanie 300 ms po przerwie w pisaniu i po Enterze (wtedy Enter nie zmienia kroku); wyniki jako karty-`radio` `name="customer_id"` z „zleceń: N” i etykietą „Wybrany”; przycisk „+ Nowy klient” pokazuje cztery obecne pola i „Wróć do wyszukiwania”; tryb w ukrytym `customer_mode`. `?klient=<id>` nadal wybiera klienta z góry. Ostrzeżenie o duplikacie na kroku 1.

- [ ] **Step 1: Testy E2E:** wpisanie nazwiska bez klikania pokazuje kartę z liczbą zleceń; wybór i przejście dalej; powtórzony telefon przy nowym kliencie otwiera krok 1 z „Ten numer jest już w bazie”, oba przyciski działają; szybkie `pressSequentially` dwóch różnych fraz kończy się wynikami drugiej.
- [ ] **Step 2:** Uruchomić → FAIL.
- [ ] **Step 3:** Zaimplementować; spóźnione odpowiedzi odrzucać licznikiem zapytań. W `order-form.ts` „Nowy klient” to przycisk.
- [ ] **Step 4:** `npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: redesign intake customer step (U3)`.

---

### Task 4: Kroki „Urządzenie” oraz „Usterka i usługi”

**Files:** Create: `intake/{toggles,step-device,step-service}.tsx` · Modify: `intake/intake-form.tsx`, `intake/parts-list.tsx` (styl), `src/components/details.tsx` (karta; podsumowanie w siatce 140 px), E2E używające „Typ urządzenia”

**Interfaces:**
- Produces: `<Toggle type="radio"|"checkbox" name value label checked? onChange? />`.
- Krok 2: „Typ urządzenia” jako grupa radiowa `name="type"` (4 obecne typy); pola `FIELDS[type]` i „Co z danymi” widoczne; „Uszkodzenia przy przyjęciu” i „Akcesoria” jako przełączniki z polem „Inne”; „Więcej: uruchamianie, blokada, stan wizualny, uwagi” (`details`) z polami `MORE_FIELDS` i zdaniem o hasłach; otwiera się samo, gdy `state.fields` zawiera któreś z nich.
- Krok 3: „Opis usterki”, usługi jako przełączniki z opisem pod wybraną, `PartsList`, „Osoba przyjmująca”, „Technik”, „Priorytet”, „Termin (opcjonalny)”. Bez wybranego typu: zdanie „Najpierw wybierz typ urządzenia” z odnośnikiem do kroku 2.

- [ ] **Step 1: Testy E2E:** istniejące trzy z `intake.spec` po zmianie na `getByRole("radio", { name: "Laptop" }).check()`; pełne przyjęcie każdego z czterech typów zapisuje zlecenie, a „Urządzenie i akcesoria” na ekranie zlecenia pokazuje wpisane pola, uszkodzenie, akcesorium i odpowiedź spod „Więcej”; desktop ze składaniem komputera i częścią → zmiana na laptop → zapis → brak sekcji części; przyjęcie samą klawiaturą (spacja zaznacza przełącznik).
- [ ] **Step 2:** Uruchomić → FAIL.
- [ ] **Step 3:** Zaimplementować; zmiana typu czyści uszkodzenia i akcesoria jak dziś (klucz z typem).
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run format:check && npm run test && npm run test:integration && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: add device and service steps with toggles (U3)`.

---

### Task 5: Zakończenie, telefon, dokumentacja

**Files:** Modify: `intake/intake-form.tsx`, `ARCHITECTURE.md`, `README.md`, `IMPLEMENTATION_LOG.md`, `TEST_REPORT.md` · Test: `e2e/intake.spec.ts`

- [ ] **Step 1: Test E2E:** po zapisie widać „Zlecenie zapisane.” i „Wystaw potwierdzenie przyjęcia”, po kliknięciu „Drukuj” prowadzi do dokumentu; dwuklik „Zapisz zlecenie” tworzy jedno zlecenie; przy 375×812 każdy krok bez poziomego przewijania, „Dalej” widoczne bez zasłaniania przez dolne menu.
- [ ] **Step 2:** Uruchomić, poprawić to, co nie przechodzi.
- [ ] **Step 3:** Porównać cztery kroki z makietą przy 1280 i 375 px (rozdział 2 mapy; różnice zamierzone w rozdziale 4).
- [ ] **Step 4:** Pełny zestaw jak w U2 zadanie 8, krok 3 → PASS; dokumentacja. Commit `docs: record U3 intake`. Push i pull request za zgodą właściciela.

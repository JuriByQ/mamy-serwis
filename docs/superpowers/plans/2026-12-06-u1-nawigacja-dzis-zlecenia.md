# U1: styl, nawigacja, Dziś i Zlecenia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zastąpić 10-pozycyjne menu czterema ekranami (Dziś, Zlecenia, Klienci, Ustawienia) i nowym stylem, bez utraty żadnej obecnej listy.

**Architecture:** Wszystkie listy to jeden ekran `/zlecenia` sterowany adresem (`widok`, `tryb`, `typ`, filtry); stare trasy przekierowuje `next.config.ts`. Bez migracji bazy: nowe widoki to filtry PostgREST na `order_list`.

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind 4, Base UI/shadcn, Supabase, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-przebudowa-ux-design.md` (rozdziały 5, 6.1, 6.2, 6.5, 7, 9, 10). Wygląd: `docs/superpowers/specs/2026-12-06-nowy-ui-mapa.md` (rozdziały 2–4) i `specs/makiety/uklad-a.html`, widoki „Dziś” i „Lista zleceń”.

**Kiedy zacząć:** po wdrożeniu P0.14. Gałąź `feature/u1-nawigacja` od aktualnej gałęzi z P0.14. Niezacommitowane zmiany P0.14 w drzewie roboczym nie należą do tych commitów.

## Global Constraints

- Przed kodem przeczytać odpowiedni przewodnik w `node_modules/next/dist/docs/` (tu: `app/api-reference/config/next-config-js/redirects.md`).
- Bez nowych migracji i zależności. `src/modules/orders/status.ts`: istniejące eksporty i reguły bez zmian.
- Teksty po polsku, strefa `Europe/Warsaw`, cele dotykowe min. 44 px, status zawsze opisany tekstem.
- Menu: „+ Nowe zlecenie”, „Dziś”, „Zlecenia”, „Klienci”, „Ustawienia”.
- Kolory: szary (przyjęte i zamknięte), niebieski (praca), bursztynowy (czekanie), zielony (do odbioru), czerwony (po terminie). Jeden główny przycisk na ekran.
- Ekran zlecenia i przyjęcie nie zmieniają układu (U2, U3); zakładki `?zakladka=` działają bez zmian. Ich przekierowania należą do U2.
- Ctrl/Cmd+K i wyszukiwarka działają jak dziś. Paleta akcji nie należy do U1.
- Testy E2E po `npm run build`, przy działającym `supabase start` i `npm run db:test-users`. Testu nieuruchomionego nie oznacza się jako zaliczonego.

## Review Focus

- Wyszukiwanie bez `widok` musi znajdować także zlecenia zamknięte (zadanie 2 i 3).
- Śmieci w adresie (`widok=x`, `tryb=x`, `typ=x`) dają ekran domyślny, nie błąd (zadania 2, 4).
- Stare zakładki przeglądarki z `?q=` zachowują szukany tekst po przekierowaniu (zadanie 6).
- „Wstecz” po zmianie filtra pokazuje w polach to samo, co adres (zadanie 3).
- Przy 375 px długi numer i nazwisko nie robią poziomego przewijania, a dolny pasek nie zasłania końca listy (zadanie 6).

---

## Struktura plików

| Plik | Odpowiedzialność |
|---|---|
| `src/app/globals.css` | tokeny kolorów |
| `src/modules/orders/status-badge.tsx` (nowy) | etykieta statusu z kolorem |
| `src/modules/orders/views.ts` (nowy) | widoki, tryby, adresy, filtry złożone (czyste funkcje) |
| `src/modules/orders/filter-bar.tsx` (nowy) | filtry działające od razu |
| `src/modules/orders/technician-board.tsx` (nowy) | tryb „Według techników” |
| `src/modules/orders/activity.tsx` (nowy) | tryb „Aktywność” |
| `src/app/(app)/page.tsx`, `zlecenia/page.tsx` | ekrany Dziś i Zlecenia |
| `src/lib/navigation.ts`, `src/components/{app-shell,sidebar-nav}.tsx` | menu |
| `next.config.ts` | przekierowania |

Usuwane w zadaniu 6: `src/app/(app)/{kolejki,diagnostyka,dziennik}/page.tsx`, `zlecenia/nieprzypisane/page.tsx`, `dokumenty/page.tsx` (zostaje `dokumenty/[id]`).

---

### Task 1: Kolory i etykieta statusu

**Files:**
- Modify: `src/app/globals.css`, `src/modules/orders/order-list.tsx`
- Create: `src/modules/orders/status-badge.tsx`
- Test: `tests/unit/status-tone.test.ts`

**Interfaces:**
- Produces: `type Tone = "grey" | "blue" | "amber" | "green"`; `statusTone(status: OrderStatus): Tone` w `src/modules/orders/views.ts`; `<StatusBadge status={OrderStatus} />`; klasy Tailwind `bg-tone-{tone}`, `text-tone-{tone}-foreground`.

- [ ] **Step 1: Test**

```ts
import { describe, expect, it } from "vitest";
import { statusTone } from "@/modules/orders/views";

describe("kolor statusu", () => {
  it.each([
    ["received", "grey"], ["completed", "grey"], ["cancelled", "grey"], ["uneconomical", "grey"],
    ["diagnostics", "blue"], ["in_progress", "blue"], ["quality_check", "blue"],
    ["waiting_diagnostics", "amber"], ["waiting_customer", "amber"], ["waiting_parts", "amber"],
    ["ready_for_pickup", "green"],
  ] as const)("%s → %s", (status, tone) => expect(statusTone(status)).toBe(tone));
});
```

- [ ] **Step 2:** `npm run test -- status-tone` → FAIL (brak modułu).
- [ ] **Step 3:** Zaimplementować `statusTone` (mapa `Record<OrderStatus, Tone>`, żeby nowy status był błędem typów) i `StatusBadge` (tekst z `STATUS_LABELS`). W `globals.css`: wartości z rozdziału 2 mapy: `--background` `#f6f6f4`, `--card` `#ffffff`, `--foreground` `#17181a`, `--muted-foreground` `#6d7076`, `--border` `#e7e7e3`, `--primary` i `--ring` `#2f5bea`, `--primary-foreground` białe, `--accent-soft` `#edf1fe`; pary `--tone-*` / `--tone-*-foreground`: grey `#eeeeeb`/`#55585e`, blue `#edf1fe`/`#2f5bea`, amber `#fcf1dc`/`#96610a`, green `#e5f5ee`/`#126b4b`, red `#fcebea`/`#bd3030` (`Tone` w CSS ma też `red` dla „Po terminie”); wszystko w `@theme inline`. W `globals.css` klasy wspólne dla etapów U1–U4: `.sd-card` (promień 14 px, odstęp 18/20 px, ramka), `.sd-tag` (pigułka 12,5 px, 550), `.sd-chip` i `.sd-chip[aria-current], .sd-chip[aria-pressed="true"]` (wybrana: tło `--foreground`, biały tekst), `.sd-segmented` (tło `#ecece8`, promień 10 px); `h1` 23 px / 650 / −0,02em; przyciski w `components/ui/button.tsx` z promieniem 9 px. `@media print` zostaje biały.
- [ ] **Step 4:** `OrderList` jak w makiecie: jedna biała karta z liniami między wierszami; po lewej krótki numer (ostatni człon, `aria-hidden`), w środku „urządzenie · klient”, pod spodem pełny numer jako odnośnik (rozciągnięty na cały wiersz), technik i termin; po prawej `StatusBadge`, „Pilne”/„Wysoki” bursztynowo, „Po terminie” czerwono. Dostępna nazwa odnośnika zostaje pełnym numerem; telefon klienta nadal widoczny, gdy dziś jest; informacja o obciętej liście bez zmian.
- [ ] **Step 5:** `npm run test && npm run typecheck && npm run lint` → PASS.
- [ ] **Step 6:** Commit `feat: add colour tokens and status badge (U1)`.

---

### Task 2: Widoki i adresy

**Files:**
- Modify: `src/modules/orders/views.ts`, `src/modules/orders/filters.ts`, `src/modules/orders/list.ts`
- Test: `tests/unit/views.test.ts`

**Interfaces:**
- Produces w `filters.ts`: `VIEWS` rozszerzone o `diagnostyka: "Diagnostyka"`, `odbior: "Do odbioru"`, `reakcja: "Wymaga reakcji"`, `wtoku: "W toku"`, `wszystkie: "Wszystkie"`; etykiety `nieprzypisane: "Bez technika"`, `przeterminowane: "Po terminie"`.
- Produces w `views.ts`:
  - `type Mode = "lista" | "technicy" | "aktywnosc"`; `readMode(value: unknown): Mode` (domyślnie `lista`)
  - `resolveView(filters: Filters, mode: Mode): View | undefined`
  - `ordersHref(filters: Filters, mode: Mode, patch?: Partial<Filters>): string` (parametry `q, widok, status, technik, priorytet, tryb`; puste i `tryb=lista` pomijane)
  - `SAVED_VIEWS: readonly View[]` = `otwarte, przeterminowane, nieprzypisane, diagnostyka, odbior, zwrot, wszystkie`; `MORE_VIEWS` = `dzis, miesiac`
  - `isQueue(view?: View): boolean` — prawda dla `nieprzypisane, diagnostyka, przeterminowane, reakcja, wtoku`
  - `tabFor(view: View | undefined, status: OrderStatus | undefined): "diagnostyka" | "dziennik" | undefined`
  - `attentionFilter(today: string): string`, `inProgressFilter(today: string): string` (argumenty `.or()`)

- [ ] **Step 1: Testy**

```ts
const f = (patch = {}) => ({ q: "", ...patch });

it("domyślnie otwarte", () => expect(resolveView(f(), "lista")).toBe("otwarte"));
it("szukanie i filtr statusu obejmują zamknięte", () => {
  expect(resolveView(f({ q: "abc" }), "lista")).toBeUndefined();
  expect(resolveView(f({ status: "completed" }), "lista")).toBeUndefined();
});
it("kolejki techników są otwarte także przy szukaniu", () =>
  expect(resolveView(f({ q: "abc" }), "technicy")).toBe("otwarte"));
it("jawny widok wygrywa", () =>
  expect(resolveView(f({ q: "a", view: "zwrot" }), "lista")).toBe("zwrot"));
it("śmieci w adresie są pomijane", () => {
  expect(readFilters({ widok: "x" }).view).toBeUndefined();
  expect(readMode("x")).toBe("lista");
});
it("adres zachowuje szukanie i filtry", () =>
  expect(ordersHref(f({ q: "a b", priority: "urgent" }), "technicy", { view: "odbior" }))
    .toBe("/zlecenia?q=a+b&widok=odbior&priorytet=urgent&tryb=technicy"));
it("zakładka zlecenia z listy", () => {
  expect(tabFor("diagnostyka", undefined)).toBe("diagnostyka");
  expect(tabFor(undefined, "in_progress")).toBe("dziennik");
  expect(tabFor("otwarte", undefined)).toBeUndefined();
});
it("wymaga reakcji: bez technika, pilne albo po terminie", () =>
  expect(attentionFilter("2026-12-06")).toBe(
    "assigned_technician.is.null,priority.eq.urgent," +
    "and(due_date.lt.2026-12-06,status.not.in.(ready_for_pickup,completed,cancelled,uneconomical))"));
it("w toku: dopełnienie terminu", () =>
  expect(inProgressFilter("2026-12-06")).toBe(
    "due_date.is.null,due_date.gte.2026-12-06," +
    "status.in.(ready_for_pickup,completed,cancelled,uneconomical)"));
```

- [ ] **Step 2:** `npm run test -- views` → FAIL.
- [ ] **Step 3:** Zaimplementować. W `list.ts` nowe gałęzie: `diagnostyka` → status w (`waiting_diagnostics`, `diagnostics`); `odbior` → `ready_for_pickup`; `reakcja` → nie `CLOSED` + `.or(attentionFilter(today))`; `wtoku` → nie `CLOSED`, technik niepusty, priorytet ≠ `urgent`, `.or(inProgressFilter(today))`; `wszystkie` → bez warunku.
- [ ] **Step 4:** Test integracyjny w `tests/integration/orders.test.ts`: dla otwartych zleceń `count(reakcja) + count(wtoku) === count(otwarte)` (te same warunki co w `build`, zapytane klientem admina z helpers). `npm run test && npm run test:integration` → PASS.
- [ ] **Step 5:** Commit `feat: add saved order views (U1)`.

---

### Task 3: Ekran Zlecenia — lista i kolejki

**Files:**
- Modify: `src/app/(app)/zlecenia/page.tsx`, `src/lib/navigation.ts` (etykieta `/zlecenia` → „Zlecenia”), `tests/unit/navigation.test.ts`
- Create: `src/modules/orders/filter-bar.tsx`, `src/modules/orders/technician-board.tsx`
- Test: `e2e/orders-views.spec.ts` (dopisać `orders-views` do `testMatch` projektu `app` w `playwright.config.ts`)

**Interfaces:**
- Consumes: wszystko z zadania 2, `StatusBadge`, `OrderList`.
- Produces: `<FilterBar filters={Filters} mode={Mode} employees={{id,name}[]} />` (klient, `router.push(ordersHref(...))` przy zmianie, pola z `key={wartość}`); `<TechnicianBoard filters={Filters} />` (serwer).

- [ ] **Step 1: Testy E2E** (zlecenie tworzone jak `newOrder` w `e2e/workflow.spec.ts`)
  - `h1` = „Zlecenia”; odnośnik „Otwarte” ma `aria-current="page"`.
  - Nowe zlecenie anulowane: nie ma go na `/zlecenia`, jest na `/zlecenia?q=<numer>` i `?widok=wszystkie`.
  - Wybór „Priorytet: Pilny” bez przycisku zmienia adres na `priorytet=urgent`; `page.goBack()` przywraca „Wszystkie” w polu.
  - Przełącznik „Według techników”: region „Nieprzypisane” zawiera nowe zlecenie; po przypisaniu „Kuba” zawiera je region „Kuba”.
  - `/zlecenia?widok=x&tryb=x` → 200, `h1` „Zlecenia”.
- [ ] **Step 2:** `npm run build && npm run e2e -- orders-views` → FAIL.
- [ ] **Step 3:** Ekran (układ z makiety: widoki-pigułki po lewej, przełącznik trybów po prawej, pod nimi filtry z dopiskiem „filtry działają od razu”): nagłówek, odnośniki `SAVED_VIEWS` i `<details>` „Więcej” z `MORE_VIEWS`, przełącznik trybów (na razie „Lista”, „Według techników”), `FilterBar` (Status, Technik, Priorytet; usunąć pole „Widok” i przycisk „Filtruj”), informacja „Wyniki dla …” z „Wyczyść”. Lista: `listOrders({...filters, view}, { queue: isQueue(view) })`, `tab={tabFor(view, filters.status)}`.
- [ ] **Step 4:** `TechnicianBoard`: przenieść logikę z `kolejki/page.tsx` (osobne zapytanie na technika, limit 500, kolejność pracy, nieaktywny widoczny tylko z otwartymi zleceniami, „Otwarte: N”), dodać kolumnę „Nieprzypisane” (`technician: "brak"`). Każda kolumna to `section` z `aria-labelledby` na nagłówku zawierającym samo imię. Filtr technika zawęża do jednej kolumny. Kolumny układają się w jedną przy wąskim ekranie.
- [ ] **Step 5:** `npm run typecheck && npm run lint && npm run test && npm run build && npm run e2e` → PASS.
- [ ] **Step 6:** Commit `feat: unify order lists and technician queues (U1)`.

---

### Task 4: Tryb „Aktywność”

**Files:**
- Create: `src/modules/orders/activity.tsx`
- Modify: `src/modules/orders/views.ts`, `src/app/(app)/zlecenia/page.tsx`
- Test: `tests/unit/views.test.ts`, `e2e/orders-views.spec.ts`

**Interfaces:**
- Produces: `type ActivityKind = "raporty" | "prace" | "dokumenty"`; `readKind(value: unknown): ActivityKind` (domyślnie `raporty`); `<Activity kind={ActivityKind} />`.

- [ ] **Step 1: Testy:** `readKind("x") === "raporty"`. E2E: `?tryb=aktywnosc&typ=dokumenty` po wystawieniu potwierdzenia przyjęcia zawiera numer zlecenia; `typ=prace` pokazuje wpis z odnośnikiem do `?zakladka=dziennik`; `typ=raporty` analogicznie do `?zakladka=diagnostyka`.
- [ ] **Step 2:** Uruchomić → FAIL.
- [ ] **Step 3:** Przenieść listy z `diagnostyka/page.tsx`, `dziennik/page.tsx`, `dokumenty/page.tsx` razem z tekstami pustej listy i limitów (`REPORT_LIMIT`, `WORK_LOG_LIMIT`, `DOCUMENT_LIMIT`). Przełącznik: „Diagnozy”, „Prace”, „Dokumenty”; w trybie aktywności bez widoków i filtrów. Trzeci tryb „Aktywność” w przełączniku.
- [ ] **Step 4:** `npm run test && npm run build && npm run e2e -- orders-views` → PASS.
- [ ] **Step 5:** Commit `feat: move recent activity into orders screen (U1)`.

---

### Task 5: Ekran „Dziś”

**Files:**
- Modify: `src/app/(app)/page.tsx`, `src/lib/navigation.ts` (etykieta `/` → „Dziś”), `tests/unit/navigation.test.ts`, `e2e/{auth.setup,auth.spec,layout.spec,workflow.spec}.ts`

**Interfaces:**
- Consumes: `countOrders`, `listOrders`, widoki `reakcja`, `wtoku`, `ordersHref`.

- [ ] **Step 1: Test** — zastąpić w `workflow.spec.ts` test „panel: karty prowadzą do list”:

```ts
test("Dziś: liczby i listy prowadzą do zleceń", async ({ page }) => {
  const order = await newOrder(page);
  await page.goto("/");
  const main = page.getByRole("main");
  for (const name of ["Po terminie", "Bez technika", "Do odbioru", "Otwarte",
                      "Przyjęte dzisiaj", "Przyjęte w miesiącu"]) {
    await expect(main.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await expect(main.getByRole("region", { name: "W toku" })).toBeVisible();
  await expect(main.getByRole("region", { name: "Wymaga reakcji" })).toBeVisible();
  await page.goto(`/zlecenia?widok=reakcja&q=${encodeURIComponent(order.number)}`);
  await expect(main.getByRole("link", { name: order.number })).toBeVisible();
  await page.goto("/");
  await main.getByRole("link", { name: /^Bez technika/ }).click();
  await expect(page).toHaveURL(/widok=nieprzypisane/);
});
```

  W `auth.setup.ts` i `auth.spec.ts` nagłówek „Dashboard” → „Dziś”; w `layout.spec.ts` tytuł „Dziś | ServiceDesk”.
- [ ] **Step 2:** `npm run build && npm run e2e -- workflow` → FAIL.
- [ ] **Step 3:** Ekran: `h1` „Dziś” z datą (`Europe/Warsaw`), 4 karty z liczbami 30 px („Po terminie” czerwona, „Do odbioru” zielona; 2×2 poniżej 820 px), dwie sekcje po 10 (`queue: true`), pod każdą „Pokaż wszystkie” (`widok=reakcja`, `widok=wtoku`), pusty stan „Brak zleceń.”, mniejszym tekstem „Przyjęte dzisiaj N” i „Przyjęte w miesiącu N”. Karty „Realizowane”, „Oczekujące na diagnostykę/części” i „Do zwrotu” zastępują filtr statusu i widoki na „Zleceniach”.
- [ ] **Step 4:** `npm run test && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: replace dashboard with today screen (U1)`.

---

### Task 6: Menu, przekierowania, telefon

**Files:**
- Modify: `src/lib/navigation.ts`, `src/components/{sidebar-nav,app-shell,global-search}.tsx`, `next.config.ts`, `src/app/(app)/klienci/page.tsx` i `klienci/[id]/page.tsx` („Baza klientów” → „Klienci”), `src/modules/documents/**` i `src/app/(app)/dokumenty/[id]/page.tsx` tylko jeśli linkują do usuwanych tras (`rg '"/(kolejki|diagnostyka|dziennik|dokumenty)"' src`)
- Delete: strony z listy pod tabelą struktury
- Modify: `src/modules/work-logs/{actions,timer-actions}.ts`, `src/modules/diagnostics/actions.ts`, `src/modules/orders/actions.ts` — `revalidatePath` dla usuwanych tras (`/dziennik`, `/diagnostyka`, `/kolejki`) zastąpić przez `/zlecenia`, bez dublowania istniejących wywołań
- Test: `tests/unit/navigation.test.ts`, `e2e/{layout,auth,diagnostics,work-logs}.spec.ts`

**Interfaces:**
- Produces: `NAV_ITEMS` = `/` „Dziś”, `/zlecenia` „Zlecenia”, `/klienci` „Klienci”, `/ustawienia` „Ustawienia”; `NEW_ORDER = { href: "/zlecenia/nowe", label: "+ Nowe zlecenie" }`; `activeHref("/zlecenia/nowe") === null`, `activeHref("/dokumenty/abc") === "/zlecenia"`.
- Przekierowania (`permanent: false`, parametry zapytania przechodzą same):

| Źródło | Cel |
|---|---|
| `/zlecenia/nieprzypisane` | `/zlecenia?widok=nieprzypisane` |
| `/kolejki` | `/zlecenia?tryb=technicy` |
| `/diagnostyka` | `/zlecenia?widok=diagnostyka` |
| `/dziennik` | `/zlecenia?tryb=aktywnosc&typ=prace` |
| `/dokumenty` | `/zlecenia?tryb=aktywnosc&typ=dokumenty` |

- [ ] **Step 1: Testy.** Jednostkowe: dokładne etykiety i przypadki `activeHref` jak wyżej. `layout.spec.ts`: linki menu = `NAV_ITEMS`; pętla tras bez zmian; osobny test `NEW_ORDER` (200, `h1` „Nowe zlecenie”). Nowe:

```ts
for (const [from, to] of [
  ["/kolejki?q=abc", /\/zlecenia\?(?=.*tryb=technicy)(?=.*q=abc)/],
  ["/zlecenia/nieprzypisane?q=abc", /\/zlecenia\?(?=.*widok=nieprzypisane)(?=.*q=abc)/],
  ["/diagnostyka", /widok=diagnostyka/],
  ["/dziennik", /typ=prace/],
  ["/dokumenty", /typ=dokumenty/],
] as const) {
  test(`stary adres ${from} prowadzi dalej`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  });
}
```

  Test telefonu przy 375×812: brak poziomego przewijania na `/` i `/zlecenia?widok=wszystkie`; widoczne „Dziś”, „Zlecenia”, „Klienci”, „+ Nowe zlecenie”; „Ustawienia” i „Wyloguj się” ukryte do kliknięcia „Więcej”; po przewinięciu na dół ostatni element listy ma dolną krawędź nad górną krawędzią menu. Przy `emulateMedia({ media: "print" })` menu niewidoczne.
  `auth.spec.ts`: do listy chronionych ścieżek dodać `NEW_ORDER.href` i pięć starych adresów.
  `diagnostics.spec.ts` („ekran Diagnostyka…”): `/zlecenia?widok=diagnostyka&q=<numer>`; wiersz pokazuje kolejno „Oczekuje na diagnostykę” i „W diagnostyce”, a jego odnośnik otwiera zakładkę z formularzem. `work-logs.spec.ts`: zamiast regionu „W realizacji” wejść na `/zlecenia?status=in_progress&q=<numer>` i kliknąć numer.
- [ ] **Step 2:** `npm run test -- navigation && npm run build && npm run e2e` → FAIL w nowych testach.
- [ ] **Step 3:** Jeden element `<nav aria-label="Menu główne">`: od `md` biały panel boczny 208 px z nazwą „ServiceDesk” i „+ Nowe zlecenie” nad listą (aktywna pozycja na tle `--background`); nad treścią wyszukiwarka jako biała karta do 460 px z podpowiedzią „⌘K”, z obecnym działaniem; poniżej `md` stały dolny pasek z przyciskiem „Więcej” (`aria-expanded`, zamyka się po zmianie strony), `main` z odstępem na pasek i `env(safe-area-inset-bottom)`, całość `print:hidden`. „+ Nowe zlecenie” to jedyny przycisk w akcencie w menu. Dodać przekierowania, usunąć stare strony.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run format:check && npm run test && npm run test:integration && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: shorten navigation and add mobile bar (U1)`.

---

### Task 7: Przegląd i dokumentacja

**Files:** Modify: `ARCHITECTURE.md`, `README.md`, `IMPLEMENTATION_LOG.md`, `TEST_REPORT.md`

- [ ] **Step 1:** Porównać Dziś i Zlecenia z makietą (rozdział 2 mapy) przy 1280×800 i 375×812. Obejrzeć Dziś, Zlecenia (3 tryby), Klientów, Ustawienia, logowanie, zlecenie, przyjęcie i wydruk A4 przy 1280 i 375 px; poprawić to, co po zmianie tokenów traci kontrast lub czytelność (bez zmiany układu zlecenia i przyjęcia).
- [ ] **Step 2:** `npm audit --omit=dev --audit-level=high && node scripts/check-bundle.mjs && npm run test:db` → jak w CI, PASS.
- [ ] **Step 3:** Dokumentacja: nowe trasy i widoki, wyniki testów tylko z faktycznych przebiegów.
- [ ] **Step 4:** Commit `docs: record U1 redesign`. Push i pull request dopiero za zgodą właściciela.

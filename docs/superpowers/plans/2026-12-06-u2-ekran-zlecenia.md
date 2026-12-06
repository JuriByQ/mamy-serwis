# U2: ekran zlecenia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zastąpić sześć zakładek zlecenia jednym ekranem z makiety: nagłówek, pasek etapów, usterka z jednym głównym przyciskiem, „Przebieg” i karty boczne.

**Architecture:** Reguły ekranu (etap, przyciski, dostępne formularze, zawartość osi) to czyste funkcje; ekran pozostaje komponentem serwerowym sterowanym adresem (`formularz`, `popraw`, `filtr`, `kolejnosc`). Istniejące formularze i akcje serwera są użyte ponownie. Bez migracji.

**Tech Stack:** Next.js 16.5 (App Router), React 19, Tailwind 4, `@base-ui/react`, Supabase, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-przebudowa-ux-design.md` (rozdziały 6.3, 7, 10). Wygląd: `docs/superpowers/specs/2026-12-06-nowy-ui-mapa.md` i `specs/makiety/uklad-a.html`, widoki „Zlecenie” i „Telefon”.

**Kiedy zacząć:** po zakończeniu U1. Gałąź `feature/u2-zlecenie` od gałęzi z U1.

## Global Constraints

- Przed kodem przeczytać w `node_modules/next/dist/docs/` przewodniki o `redirect`, `searchParams` i `Link`.
- Bez migracji i nowych zależności. `NEXT`, `offered()`, `needsReason()` i akcje serwera zachowują zachowanie.
- Termin i priorytet tylko do odczytu. Zlecenie zamknięte (`CLOSED`) tylko do odczytu; wydanie lub zwrot i nowe wersje dokumentów działają jak dziś.
- Jeden główny przycisk na ekran; pozostałe w wariancie `outline`. Cele dotykowe min. 44 px, pełna obsługa klawiaturą, status opisany tekstem.
- Błąd zapisu nie czyści pól (formularze przez `onSubmit`, jak dziś).
- Przy 375×812 bez przewijania: numer, klient, status, usterka i główna akcja.
- Teksty po polsku, `Europe/Warsaw`. E2E po `npm run build`; testu nieuruchomionego nie oznacza się jako zaliczonego.

## Review Focus

- Status zmieniony w drugim oknie, gdy okienko jest otwarte: komunikat o konflikcie, okienko i notatka zostają (zadanie 3).
- `?formularz=wydanie` przy statusie, który na to nie pozwala, albo `popraw=` z obcym lub już poprawionym wpisem: zwykły ekran, bez błędu i bez korekty (zadania 1, 5).
- Raport „brak usterki”, potem korekta na inny wynik: główny przycisk znów brzmi „Rozpocznij naprawę” (zadanie 1).
- Długi opis bez spacji i długie nazwisko przy 375 px: brak poziomego przewijania, dolny pasek nie zasłania końca strony (zadanie 7).
- Otwarte dwa pomiary różnych czynności i zmiana wybranej: żaden nie znika z ekranu (zadanie 6).

---

## Struktura plików

| Plik | Odpowiedzialność |
|---|---|
| `src/modules/orders/stage.ts` (nowy) | etapy, przyciski, dostępne formularze |
| `src/modules/orders/feed.ts`, `feed.tsx` (nowe) | filtrowanie i widok „Przebiegu” |
| `src/modules/orders/{order-header,step-bar,order-actions,status-dialog,order-side,entry-panel,back-link}.tsx` (nowe) | części ekranu |
| `src/modules/orders/timeline.ts` | zdarzenia z rodzajem i identyfikatorem źródła |
| `src/modules/work-logs/{stopwatch.tsx,timer.ts}` | zwarty stoper |
| `src/app/(app)/zlecenia/[id]/page.tsx` | złożenie ekranu, stare adresy |
| `e2e/helpers.ts`, `e2e/order-screen.spec.ts` (nowy) | wspólne kroki i testy |

Usuwane: `orders/history.tsx`, `StatusForm` z `order-forms.tsx`, `diagnostics/report-list.tsx` i `work-logs/log-list.tsx`, jeśli po zadaniu 5 nic ich nie importuje.

---

### Task 1: Etapy, przyciski i formularze

**Files:** Create: `src/modules/orders/stage.ts` · Modify: `src/modules/orders/status.ts` (tylko teksty `HINTS`: bez „zakładka” i „powyżej”) · Test: `tests/unit/stage.test.ts`

**Interfaces — Produces:**

```ts
export const STAGES: readonly { label: string; statuses: readonly OrderStatus[] }[];
export function stageIndex(status: OrderStatus): number | null; // null: cancelled, uneconomical
export type Report = "none" | "no_fault" | "other";
export type EntryForm = "praca" | "diagnoza" | "kontrola" | "wydanie";
export type OrderAction =
  | { kind: "status"; to: OrderStatus; label: string }
  | { kind: "form"; form: EntryForm; label: string }
  | { kind: "document"; label: string };
export function orderActions(input: { status: OrderStatus; report: Report; released: boolean }):
  { primary: OrderAction; menu: OrderAction[] };
export function visibleForm(value: unknown, status: OrderStatus, released: boolean): EntryForm | null;
```

Etapy: „Przyjęte” (`received`), „Diagnoza” (`waiting_diagnostics`, `diagnostics`), „Naprawa” (`waiting_customer`, `waiting_parts`, `in_progress`), „Kontrola” (`quality_check`), „Odbiór” (`ready_for_pickup`, `completed`).

Etykiety przycisków:

| Status | Główny | Menu (w tej kolejności) |
|---|---|---|
| `received` | Przekaż do diagnostyki | Anuluj zlecenie |
| `waiting_diagnostics` | Rozpocznij diagnostykę | Anuluj zlecenie |
| `diagnostics`, `none` | Dodaj diagnozę (`diagnoza`) | Czekam na części, Czekam na decyzję klienta, Rozpocznij naprawę, Naprawa nieopłacalna, Anuluj zlecenie |
| `diagnostics`, `other` | Rozpocznij naprawę | Czekam na części, Czekam na decyzję klienta, Naprawa nieopłacalna, Anuluj zlecenie, Dodaj diagnozę |
| `diagnostics`, `no_fault` | Przekaż do kontroli | Czekam na części, Czekam na decyzję klienta, Rozpocznij naprawę, Naprawa nieopłacalna, Anuluj zlecenie, Dodaj diagnozę |
| `waiting_customer` | Klient się zgodził: napraw | Naprawa nieopłacalna, Anuluj zlecenie |
| `waiting_parts` | Części dotarły: napraw | Anuluj zlecenie |
| `in_progress` | Przekaż do kontroli | Czekam na części, Czekam na decyzję klienta, Anuluj zlecenie |
| `quality_check` | Wykonaj kontrolę (`kontrola`) | Wróć do naprawy, Anuluj zlecenie |
| `ready_for_pickup` | Wydaj sprzęt (`wydanie`) | — |
| `cancelled`, `uneconomical`, bez wydania | Zwróć sprzęt (`wydanie`) | — |
| `completed` albo `released` | Drukuj dokument wydania (`document`) | — |

`visibleForm`: `praca` i `diagnoza` tylko poza `CLOSED`; `kontrola` tylko `quality_check`; `wydanie` tylko gdy główną akcją jest ten formularz.

- [ ] **Step 1: Testy**

```ts
const targets = (status: OrderStatus, report: Report) => {
  const { primary, menu } = orderActions({ status, report, released: false });
  return [primary, ...menu].flatMap((a) => (a.kind === "status" ? [a.to] : [])).sort();
};

it.each(Object.keys(STATUS_LABELS) as OrderStatus[])("%s: dokładnie przejścia z offered()", (status) => {
  for (const report of ["none", "no_fault", "other"] as const)
    expect(targets(status, report)).toEqual([...offered(status, report === "no_fault")].sort());
});
```

Dodatkowo: tabela etykiet powyżej jako `it.each` (główna i menu, dosłownie); `stageIndex("waiting_parts") === 2`, `stageIndex("cancelled") === null`; `visibleForm("wydanie", "in_progress", false) === null`, `visibleForm("wydanie", "cancelled", false) === "wydanie"`, `visibleForm("wydanie", "cancelled", true) === null`, `visibleForm("praca", "completed", true) === null`, `visibleForm("x", "in_progress", false) === null`.

- [ ] **Step 2:** `npm run test -- stage` → FAIL (brak modułu).
- [ ] **Step 3:** Zaimplementować; menu budować z `offered()` i mapy etykiet `Record<OrderStatus, string>`, bez drugiej tabeli przejść.
- [ ] **Step 4:** `npm run test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat: add order stage and action rules (U2)`.

---

### Task 2: Zdarzenia „Przebiegu”

**Files:** Create: `src/modules/orders/feed.ts` · Modify: `src/modules/orders/timeline.ts` · Test: `tests/unit/feed.test.ts` (istniejący `history.test.ts` bez zmian)

**Interfaces — Produces:**

```ts
// timeline.ts
export type EventKind = "intake" | "quality" | "release" | "status" | "technician" | "diagnosis" | "work" | "document";
export type TimelineEvent = { key: string; kind: EventKind; sourceId: string; at: string; title: string; detail: string | null };
// feed.ts
export const FEED_FILTERS = { diagnozy: "Diagnozy", prace: "Prace", zmiany: "Zmiany" } as const; // U4 dodaje notatki
export type FeedFilter = keyof typeof FEED_FILTERS;
export function readFeedFilter(value: unknown): FeedFilter | undefined;
export function feed(source: TimelineSource, options?: { filter?: FeedFilter; oldestFirst?: boolean }): TimelineEvent[];
```

`diagnosis` → `diagnozy`, `work` → `prace`, pozostałe → `zmiany`. Domyślnie od najnowszego.

- [ ] **Step 1: Testy** na źródle z przyjęciem, raportem, wpisem i dokumentem: domyślna kolejność to odwrotność `timeline()`; `oldestFirst` równa się `timeline()`; filtr `prace` zostawia tylko `kind === "work"` z `sourceId` równym id wpisu; `zmiany` zawiera przyjęcie i dokument; `readFeedFilter("x") === undefined`.
- [ ] **Step 2:** `npm run test -- feed` → FAIL.
- [ ] **Step 3:** Zaimplementować. `sourceId` to identyfikator przekazywany dziś do `add`.
- [ ] **Step 4:** `npm run test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat: add filtered order feed (U2)`.

---

### Task 3: Nagłówek, etapy, główny przycisk i okno statusu

**Files:** Create: `src/modules/orders/{order-header,step-bar,order-actions,status-dialog}.tsx`, `src/modules/devices/title.ts`, `e2e/order-screen.spec.ts` · Modify: `zlecenia/[id]/page.tsx`, `orders/order-forms.tsx` (usunąć `StatusForm`), `documents/issue-button.tsx`, `e2e/helpers.ts`, `e2e/order-form.ts`, E2E używające „Nowy status”, `playwright.config.ts` (`order-screen` w `testMatch`)

**Interfaces:**
- Consumes: `orderActions`, `stageIndex`, `STAGES`, `StatusBadge`, `changeStatus(orderId, expected, prev, formData{to,reason})`.
- Produces: `deviceTitle(device: DeviceRow): string` („Laptop Lenovo T480”; sam typ, gdy brak producenta i modelu); `<StepBar status />` (lista z `aria-current="step"`; przy `cancelled` i `uneconomical` wyszarzona, z nazwą statusu); `<OrderActions orderId status report released releaseDocumentId? />`; `<StatusDialog orderId expected to label onClose />`; `IssueButton` przyjmuje `variant?: "default" | "outline"` (domyślnie `outline`, jak dziś).
- Produces w testach: `changeStatus(page, action: string, expected: string, note = "")` w `e2e/helpers.ts`: klika przycisk `action`, a gdy go nie ma — otwiera „Więcej działań” i klika pozycję; w oknie (`role="dialog"`) wpisuje „Notatka”, klika „Potwierdź”; czeka na `order-status` = `expected`.
- Układ nagłówka: odnośnik wstecz i `data-testid="order-number"` z pełnym numerem; `h1` = `deviceTitle · nazwa klienta`; telefon i data przyjęcia; po prawej `order-status`, priorytet (gdy nie „Normalny”), „Przeterminowane”. `saveOrder` w `order-form.ts` sprawdza numer przez `order-number`.

- [ ] **Step 1: Testy E2E** w `order-screen.spec.ts`:
  - Nowe zlecenie: `h1` zawiera „Laptop” i nazwisko; `order-number` pasuje do dotychczasowego wzorca; krok „Przyjęte” ma `aria-current="step"`.
  - „Przekaż do diagnostyki” → okno → „Potwierdź” → status „Oczekuje na diagnostykę”, krok „Diagnoza”.
  - „Anuluj zlecenie” bez notatki: alert w oknie, okno zostaje; z notatką: „Anulowane”, pasek wyszarzony, główny przycisk „Zwróć sprzęt”.
  - Konflikt: dwie karty na tym samym zleceniu, w pierwszej zmiana statusu, w drugiej otwarte wcześniej okno z notatką „zostaje” → alert „Status zmienił się w międzyczasie. Odśwież stronę.”, pole nadal ma „zostaje”.
  - Klawiatura: `Escape` zamyka okno, fokus wraca na przycisk.
- [ ] **Step 2:** `npm run build && npm run e2e -- order-screen` → FAIL.
- [ ] **Step 3:** Zaimplementować; okno na `Dialog` z `@base-ui/react`, napis „Notatka (wymagana)” lub „Notatka (opcjonalna)” według `needsReason`, przyciski „Potwierdź” i „Wróć”. Akcje `kind: "form"` to odnośniki; do zadania 5 `diagnoza` prowadzi na `?zakladka=diagnostyka`, a `kontrola` i `wydanie` na kotwicę formularza widocznego jak dziś, potem wszystkie na `?formularz=…`. Usunąć `StatusForm`; podpowiedź `HINTS` pod przyciskami. Przepisać w E2E wszystkie użycia „Nowy status” na nowy `changeStatus`.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run test && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: add order header, stage bar and status dialog (U2)`.

---

### Task 4: Karty boczne

**Files:** Create: `src/modules/orders/order-side.tsx` · Modify: `zlecenia/[id]/page.tsx`, `orders/order-forms.tsx` (zwarty `TechnicianForm`), `src/modules/customers/queries.ts` · Test: `e2e/order-screen.spec.ts`

**Interfaces:**
- Produces: `countOrdersByCustomer(ids: string[]): Promise<Record<string, number>>` (wywołuje `requireAdmin`); `<OrderSide order employees active />`.
- Karty: (1) technik (`TechnicianForm`, `data-testid="order-technician"`; przy zamkniętym tekst „Zlecenie jest zamknięte, nie można zmienić technika.”), termin, priorytet; (2) zwijane `details`: „Urządzenie i akcesoria” (`id="urzadzenie"`, `describeDevice`), „Klient” (odnośnik, telefon, e-mail, „Wcześniejsze zlecenia: N” = licznik minus 1), „Usługi i części”, „Przyjęcie” (data, osoba), „Dokumenty” (`id="dokumenty"`, otwarte: `DocumentList`, „Wystaw potwierdzenie przyjęcia” lub „Wystaw nową wersję przyjęcia”, po wydaniu nowa wersja wydania z `PrintPicker`, zdanie o kopii danych).

- [ ] **Step 1: Testy E2E:** po przyjęciu w „Dokumenty” działa wystawienie potwierdzenia i odnośnik „Potwierdzenie przyjęcia, wersja 1”; „Urządzenie i akcesoria” pokazuje wybrane akcesorium; drugie zlecenie tego samego klienta pokazuje „Wcześniejsze zlecenia: 1”; zmiana technika działa i widać „Technik zapisany.”.
- [ ] **Step 2:** Uruchomić → FAIL.
- [ ] **Step 3:** Zaimplementować; układ `lg:grid-cols-[minmax(0,1fr)_330px]` z odstępem 22 px. Po `?zapisano=1` komunikat „Zlecenie zapisane.”, a gdy brak dokumentu przyjęcia — pod nim „Wystaw potwierdzenie przyjęcia” (`outline`).
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run test && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: add order side cards (U2)`.

---

### Task 5: „Przebieg”, formularze i koniec zakładek

**Files:** Create: `src/modules/orders/{feed.tsx,entry-panel.tsx,legacy-tab.ts}` · Modify: `zlecenia/[id]/page.tsx`, `diagnostics/report-form.tsx`, `work-logs/log-form.tsx`, `orders/views.ts`, `orders/order-list.tsx`, `orders/activity.tsx`, `src/modules/documents/**` i `work-logs/**` teksty o zakładkach i „sekcji” · Delete: według „Struktura plików” · Test: `tests/unit/legacy-tab.test.ts`, `e2e/{order-screen,diagnostics,work-logs,history,documents,timer}.spec.ts`

**Interfaces:**
- Produces: `legacyTab(tab: unknown): string | undefined` — `diagnostyka` → `?filtr=diagnozy`, `dziennik` → `?filtr=prace`, `historia` → `""`, `urzadzenie` → `#urzadzenie`, `dokumenty` → `#dokumenty`, inne → `undefined`. Strona wywołuje `redirect(`/zlecenia/${id}${suffix}`)`.
- Produces: `WorkLogForm` dostaje `corrects?: string` (początkowa „Korekta”), `ReportForm` dostaje `correct?: boolean` (początkowo zaznaczona korekta ostatniego raportu). Obcy albo już poprawiony identyfikator daje zwykły nowy wpis.
- Produces: `feedFilterFor(view, status): FeedFilter | undefined` w `views.ts` zastępuje `tabFor`; `OrderList` ma `filter?: FeedFilter` zamiast `tab`.
- Widok: region „Przebieg”; pigułki „Wszystko” i `FEED_FILTERS` (`?filtr=`), przełącznik „Od najstarszego” (`?kolejnosc=najstarsze`); raport pokazuje wszystkie pola z `describeReport`, wpis pełny opis, czas i pracownika; oznaczenia „Korekta” i „Poprawiony nowszym wpisem” jak dziś; „Popraw” przy ostatnim raporcie i przy każdym wpisie z `currentLogs`, tylko poza `CLOSED`; zdarzenie dokumentu jest odnośnikiem do `/dokumenty/{id}`.
- `EntryPanel` pod usterką renderuje formularz z `visibleForm`: `WorkLogForm`, `ReportForm`, `QualityForm` albo `ReleaseForm` (te same właściwości co dziś `Closing`), z odnośnikiem „Zamknij formularz”. „+ Dodaj wpis” to menu „Praca”, „Diagnoza” (poza `CLOSED`).

- [ ] **Step 1: Testy:** jednostkowy `legacyTab` dla sześciu przypadków. E2E:
  - `history.spec`: bez klikania „Historia”; region „Przebieg” z włączonym „Od najstarszego” ma dotychczasową listę siedmiu zdarzeń.
  - `diagnostics.spec` i `work-logs.spec`: zapis przez „+ Dodaj wpis”; treść widać w „Przebiegu”; „Popraw” tworzy korektę; błąd walidacji zostawia wpisany tekst; po anulowaniu nie ma „+ Dodaj wpis” ani „Popraw”.
  - `documents.spec`: przed kontrolą klik „Wykonaj kontrolę”, przed wydaniem „Wydaj sprzęt” lub „Zwróć sprzęt”; regiony i pola bez zmian.
  - `order-screen.spec`: `?zakladka=dziennik` → adres z `filtr=prace`; nie istnieje nawigacja „Zakładki zlecenia”; `?formularz=wydanie` w statusie „Przyjęte” → brak formularza, 200; `?formularz=praca&popraw=<losowy uuid>` → formularz z „Nowy, bez korekty”.
- [ ] **Step 2:** `npm run test -- legacy-tab && npm run build && npm run e2e` → FAIL w nowych asercjach.
- [ ] **Step 3:** Zaimplementować i usunąć zakładki. Odnośniki z list i trybu „Aktywność” prowadzą na `?filtr=`.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run format:check && npm run test && npm run build && npm run e2e` → PASS; `rg "zakladka" src` zwraca tylko `legacy-tab.ts` i `page.tsx`.
- [ ] **Step 5:** Commit `feat: replace order tabs with one feed (U2)`.

---

### Task 6: Zwarty stoper

**Files:** Modify: `src/modules/work-logs/{stopwatch.tsx,timer.ts}`, `zlecenia/[id]/page.tsx` · Test: `tests/unit/timer.test.ts`, `e2e/timer.spec.ts`

**Interfaces:**
- Produces: `defaultActivity(status: OrderStatus, timers: Timer[]): Activity` — trwający pomiar, inaczej pierwszy otwarty, inaczej `diagnostics` dla `waiting_diagnostics` i `diagnostics`, `testing` dla `quality_check`, w pozostałych `repair`; `stopwatchRows(timers: Timer[], selected: Activity): Activity[]` — wybrana, potem inne z otwartym pomiarem, bez powtórzeń.
- Stoper (region „Stoper”, `id="stoper"`, karta nad kartami bocznymi, tylko poza `CLOSED`): „Technik”, „Czynność”, dla każdej pozycji `stopwatchRows` grupa o nazwie czynności z licznikiem (wybrana: 26 px), przyciskiem „Start” / „Pauza” / „Wznów” i „Zakończ krok”. `Finish`, odrzucanie i akcje bez zmian.

- [ ] **Step 1: Testy.** Jednostkowe: wszystkie gałęzie `defaultActivity`; `stopwatchRows` przy dwóch otwartych pomiarach i trzeciej wybranej daje trzy pozycje. E2E `timer.spec`: wybór „Czynność” zamiast grupy z ośmiu wierszy, „Start” zamiast „Play”; po starcie „Diagnostyka” i wybraniu „Testowanie” grupa „Diagnostyka” nadal jest widoczna.
- [ ] **Step 2:** Uruchomić → FAIL.
- [ ] **Step 3:** Zaimplementować; wybrana czynność to stan w `Stopwatch` (U4 użyje go dla notatki).
- [ ] **Step 4:** `npm run test && npm run build && npm run e2e -- timer order-screen` → PASS.
- [ ] **Step 5:** Commit `feat: compact the stopwatch (U2)`.

---

### Task 7: Powrót do listy i telefon

**Files:** Create: `src/modules/orders/back-link.tsx` · Modify: `src/app/(app)/page.tsx`, `zlecenia/page.tsx`, `orders/order-header.tsx`, `orders/order-actions.tsx`, `src/lib/navigation.ts`, `src/components/sidebar-nav.tsx` · Test: `tests/unit/navigation.test.ts`, `e2e/order-screen.spec.ts`

**Interfaces:**
- Produces: `<RememberList />` zapisuje `pathname + search` w `sessionStorage["servicedesk:lista"]` na „Dziś” i „Zlecenia”; `<BackLink />` czyta to po zamontowaniu: „← Dziś” albo „← Zlecenia”, domyślnie `/zlecenia`; wartość inna niż `/` lub zaczynająca się od `/zlecenia` jest ignorowana.
- Produces: `isOrderScreen(pathname: string): boolean` — prawda tylko dla `/zlecenia/<uuid>`.
- Poniżej `md` na ekranie zlecenia: dolne menu ukryte; stały pasek akcji (ten sam element `OrderActions`, nie kopia) z głównym przyciskiem na całą szerokość, pod nim „+ Wpis”, „Stoper” (odnośnik `#stoper`), „•••”; `padding-bottom` strony i `env(safe-area-inset-bottom)`; `print:hidden`.

- [ ] **Step 1: Testy.** `isOrderScreen("/zlecenia/nowe") === false`, `isOrderScreen("/zlecenia/<uuid>") === true`. E2E: z `/zlecenia?widok=wszystkie&priorytet=normal&q=<numer>` wejście w zlecenie i „← Zlecenia” wraca na ten sam adres; bez historii prowadzi na `/zlecenia`. Przy 375×812 z opisem 600 znaków bez spacji i nazwiskiem 80 znaków: brak poziomego przewijania; `order-number`, `h1`, `order-status`, nagłówek usterki i główny przycisk mają `boundingBox().y + height <= 812`; po przewinięciu na dół ostatni element nie jest pod paskiem.
- [ ] **Step 2:** Uruchomić → FAIL.
- [ ] **Step 3:** Zaimplementować; długi opis usterki na telefonie skrócony do 4 wierszy z „Pokaż całość”.
- [ ] **Step 4:** `npm run test && npm run build && npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: add return link and mobile action bar (U2)`.

---

### Task 8: Przegląd z makietą i dokumentacja

**Files:** Modify: `ARCHITECTURE.md`, `README.md`, `IMPLEMENTATION_LOG.md`, `TEST_REPORT.md`

- [ ] **Step 1:** Porównać z makietą przy 1280×800 i 375×812 według rozdziału 2 mapy, dla zleceń w statusach: przyjęte, w diagnostyce, w realizacji, kontrola, gotowe, wydane, anulowane. Poprawić różnice spoza rozdziału 4 mapy.
- [ ] **Step 2:** Przejść jedno zlecenie od przyjęcia do wydania samą klawiaturą.
- [ ] **Step 3:** `npm run format:check && npm run lint && npm run typecheck && npm run test && npm run test:integration && npm run test:db && npm run build && npm run e2e && node scripts/check-bundle.mjs` → PASS.
- [ ] **Step 4:** Dokumentacja z wynikami faktycznych przebiegów. Commit `docs: record U2 order screen`. Push i pull request za zgodą właściciela.

import type { FeedFilter } from "./feed";
import type { Filters, View } from "./filters";
import { NEVER_OVERDUE, type OrderStatus } from "./status";

export type Tone = "grey" | "blue" | "amber" | "green";

const TONES: Record<OrderStatus, Tone> = {
  received: "grey",
  waiting_diagnostics: "amber",
  diagnostics: "blue",
  waiting_customer: "amber",
  waiting_parts: "amber",
  in_progress: "blue",
  quality_check: "blue",
  ready_for_pickup: "green",
  completed: "grey",
  cancelled: "grey",
  uneconomical: "grey",
};

/** Kolor etykiety statusu; sam status zawsze stoi też słownie. */
export const statusTone = (status: OrderStatus) => TONES[status];

export type Mode = "lista" | "technicy" | "aktywnosc";

export const readMode = (value: unknown): Mode =>
  value === "technicy" || value === "aktywnosc" ? value : "lista";

/** Bez `widok`: lista pokazuje otwarte, ale szukanie i filtr statusu obejmują też zamknięte. */
export function resolveView(filters: Filters, mode: Mode): View | undefined {
  if (filters.view) return filters.view;
  if (mode === "technicy") return "otwarte";
  return filters.q || filters.status ? undefined : "otwarte";
}

export function ordersHref(filters: Filters, mode: Mode, patch: Partial<Filters> = {}) {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams();
  for (const [name, value] of [
    ["q", next.q],
    ["widok", next.view],
    ["status", next.status],
    ["technik", next.technician],
    ["priorytet", next.priority],
    ["tryb", mode === "lista" ? "" : mode],
  ]) {
    if (value) params.set(name!, value);
  }
  const query = params.toString();
  return query ? `/zlecenia?${query}` : "/zlecenia";
}

export const SAVED_VIEWS: readonly View[] = [
  "otwarte",
  "przeterminowane",
  "nieprzypisane",
  "diagnostyka",
  "odbior",
  "zwrot",
  "wszystkie",
];
export const MORE_VIEWS: readonly View[] = ["dzis", "miesiac"];

/** Listy w kolejności pracy: priorytet, termin, najstarsze. */
const QUEUES: readonly View[] = [
  "nieprzypisane",
  "diagnostyka",
  "przeterminowane",
  "reakcja",
  "wtoku",
];
export const isQueue = (view?: View) => view !== undefined && QUEUES.includes(view);

/** Filtr „Przebiegu”, z którym odnośnik z listy otwiera zlecenie. */
export function feedFilterFor(
  view: View | undefined,
  status: OrderStatus | undefined,
): FeedFilter | undefined {
  if (view === "diagnostyka" || status === "waiting_diagnostics" || status === "diagnostics") {
    return "diagnozy";
  }
  return status === "in_progress" ? "prace" : undefined;
}

const settled = `(${NEVER_OVERDUE.join(",")})`;

/** Argumenty `.or()`: „Wymaga reakcji” i jego dopełnienie „W toku”. */
export const attentionFilter = (today: string) =>
  "assigned_technician.is.null,priority.eq.urgent," +
  `and(due_date.lt.${today},status.not.in.${settled})`;
export const inProgressFilter = (today: string) =>
  `due_date.is.null,due_date.gte.${today},status.in.${settled}`;

export const ACTIVITY_KINDS = {
  raporty: "Diagnozy",
  prace: "Prace",
  dokumenty: "Dokumenty",
} as const;
export type ActivityKind = keyof typeof ACTIVITY_KINDS;
export const readKind = (value: unknown): ActivityKind =>
  value === "prace" || value === "dokumenty" ? value : "raporty";

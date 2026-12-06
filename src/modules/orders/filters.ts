import { PRIORITIES, STATUS_LABELS, type OrderStatus, type Priority } from "./status";

export const VIEWS = {
  dzis: "Przyjęte dzisiaj",
  miesiac: "Przyjęte w miesiącu",
  otwarte: "Otwarte",
  nieprzypisane: "Bez technika",
  przeterminowane: "Po terminie",
  diagnostyka: "Diagnostyka",
  odbior: "Do odbioru",
  zwrot: "Do zwrotu",
  wszystkie: "Wszystkie",
  reakcja: "Wymaga reakcji",
  wtoku: "W toku",
} as const;
export type View = keyof typeof VIEWS;

export type Filters = {
  q: string;
  status?: OrderStatus;
  priority?: Priority;
  /** Identyfikator pracownika albo `brak`. */
  technician?: string;
  view?: View;
};

export type SearchParams = Record<string, string | string[] | undefined>;

const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Nieznane wartości z adresu są pomijane. */
export function readFilters(params: SearchParams): Filters {
  const one = (name: string) => (typeof params[name] === "string" ? (params[name] as string) : "");
  const status = one("status");
  const priority = PRIORITIES.find((item) => item.value === one("priorytet"))?.value;
  const technician = one("technik");
  const view = one("widok");
  return {
    q: one("q").trim(),
    status: Object.hasOwn(STATUS_LABELS, status) ? (status as OrderStatus) : undefined,
    priority,
    technician: technician === "brak" || GUID.test(technician) ? technician : undefined,
    view: Object.hasOwn(VIEWS, view) ? (view as View) : undefined,
  };
}

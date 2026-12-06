import type { Priority } from "@/modules/orders/status";

/** E8: okres statystyk liczony od przyjęcia zlecenia. */
export const PERIODS = {
  "7": { days: 7, label: "7 dni" },
  "30": { days: 30, label: "30 dni" },
  "90": { days: 90, label: "90 dni" },
  "365": { days: 365, label: "Rok" },
} as const;
export type Period = keyof typeof PERIODS;
export const DEFAULT_PERIOD: Period = "30";

export const readPeriod = (value: unknown): Period =>
  typeof value === "string" && Object.hasOwn(PERIODS, value) ? (value as Period) : DEFAULT_PERIOD;

/** Przedział [od, do): ostatnie `days` dni do teraz. */
export function periodRange(period: Period, now = Date.now()) {
  const day = 24 * 60 * 60 * 1000;
  return {
    from: new Date(now - PERIODS[period].days * day).toISOString(),
    to: new Date(now + 1000).toISOString(),
  };
}

/** Wiersz funkcji `stats_orders`; liczby z bazy (bigint) przychodzą jako number. */
export type OrderStats = {
  priority: Priority;
  received: number;
  sla_finished: number;
  sla_running: number;
  avg_sla_seconds: number | null;
  with_limit: number;
  breached: number;
  avg_work_seconds: number | null;
  avg_calendar_seconds: number | null;
};

/** Wiersz funkcji `stats_technicians`. */
export type TechnicianStats = {
  employee_id: string;
  name: string;
  work_seconds: number;
  work_orders: number;
  sessions: number;
};

const ORDER: Priority[] = ["normal", "high", "urgent"];
export const byPriority = (rows: OrderStats[]) =>
  [...rows].sort((a, b) => ORDER.indexOf(a.priority) - ORDER.indexOf(b.priority));

/** Przekroczenia tylko tam, gdzie ustalono limit; bez limitu nie zgadujemy. */
export function breachText(row: Pick<OrderStats, "with_limit" | "breached">): string {
  return row.with_limit === 0 ? "brak limitu" : `${row.breached} z ${row.with_limit}`;
}

export const totals = (rows: OrderStats[]) => ({
  received: rows.reduce((sum, row) => sum + row.received, 0),
  finished: rows.reduce((sum, row) => sum + row.sla_finished, 0),
  breached: rows.reduce((sum, row) => sum + row.breached, 0),
  withLimit: rows.reduce((sum, row) => sum + row.with_limit, 0),
});

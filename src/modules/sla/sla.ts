import type { Priority } from "@/modules/orders/status";

/** Wiersz widoku `order_times`: trzy czasy zlecenia, osobno (nie wolno ich mieszać). */
export type OrderTimes = {
  order_id: string;
  priority: Priority;
  received_at: string;
  sla_end: string | null;
  closed_at: string | null;
  /** Od przyjęcia do wydania albo do teraz. */
  calendar_seconds: number;
  /** Suma wpisów dziennika pracy. */
  work_seconds: number;
  paused_seconds: number;
  /** Od przyjęcia do końca SLA, bez pauz. */
  sla_seconds: number;
  sla_running: boolean;
  paused_reason: "waiting_customer" | "waiting_parts" | null;
  limit_seconds: number | null;
  /** `null`, gdy dla priorytetu nie ustalono limitu. */
  sla_breached: boolean | null;
};

export type SlaPause = {
  id: number;
  pause_reason: "waiting_customer" | "waiting_parts";
  paused_at: string;
  resumed_at: string | null;
};

export type SlaLimit = { priority: Priority; limit_hours: number | null };

export const PAUSE_REASONS = {
  waiting_customer: "czeka na klienta",
  waiting_parts: "czeka na części",
} as const;

/** „3 godz. 5 min”, „2 dni 4 godz.”; od minuty w górę, pod minutą „mniej niż minuta”. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(Math.max(0, totalSeconds) / 60);
  if (minutes < 1) return "mniej niż minuta";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days > 0) {
    return hours === 0
      ? `${days} ${days === 1 ? "dzień" : "dni"}`
      : `${days} ${days === 1 ? "dzień" : "dni"} ${hours} godz.`;
  }
  if (hours > 0) return rest === 0 ? `${hours} godz.` : `${hours} godz. ${rest} min`;
  return `${rest} min`;
}

export type SlaBadge = { text: string; tone: "red" | "amber" | "grey" };

/** Znacznik w nagłówku zlecenia. Przekroczenie tylko przy ustalonym limicie. */
export function slaBadge(times: OrderTimes | null): SlaBadge | null {
  if (!times) return null;
  if (times.sla_breached) return { text: "SLA przekroczone", tone: "red" };
  if (times.sla_running && times.paused_reason) {
    return { text: `SLA wstrzymane: ${PAUSE_REASONS[times.paused_reason]}`, tone: "amber" };
  }
  const prefix = times.sla_running ? "SLA" : "SLA zakończone";
  return { text: `${prefix}: ${formatDuration(times.sla_seconds)}`, tone: "grey" };
}

export const limitLabel = (hours: number | null) =>
  hours === null ? "nie ustalono" : `${hours} godz.`;

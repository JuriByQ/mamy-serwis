import type { OrderStatus } from "../orders/status";
import type { Activity } from "./activities";

/** Otwarty pomiar; `seconds` to czas zmierzony do chwili odczytu strony. */
export type Timer = {
  id: string;
  activity: Activity;
  employee_id: string;
  seconds: number;
  running: boolean;
};

export type TimerRow = {
  id: string;
  activity: Activity;
  employee_id: string;
  elapsed_seconds: number;
  running_since: string | null;
};

export function readTimer(row: TimerRow, now = Date.now()): Timer {
  const since = row.running_since ? (now - Date.parse(row.running_since)) / 1000 : 0;
  return {
    id: row.id,
    activity: row.activity,
    employee_id: row.employee_id,
    seconds: row.elapsed_seconds + Math.max(0, Math.floor(since)),
    running: row.running_since !== null,
  };
}

const two = (value: number) => String(value).padStart(2, "0");

export const formatClock = (total: number) =>
  `${two(Math.floor(total / 3600))}:${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;

/** Tak samo zaokrągla `finish_timer` w bazie. */
export const measuredMinutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Podpowiedź w stoperze: trwający pomiar, potem otwarty, potem czynność pasująca do etapu. */
export function defaultActivity(status: OrderStatus, timers: Timer[]): Activity {
  const open = timers.find((timer) => timer.running) ?? timers[0];
  if (open) return open.activity;
  if (status === "waiting_diagnostics" || status === "diagnostics") return "diagnostics";
  return status === "quality_check" ? "testing" : "repair";
}

/** Wybrana czynność i wszystkie inne z otwartym pomiarem, żeby żaden nie zniknął z oczu. */
export const stopwatchRows = (timers: Timer[], selected: Activity): Activity[] => [
  selected,
  ...timers.map((timer) => timer.activity).filter((activity) => activity !== selected),
];

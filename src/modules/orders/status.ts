export const STATUS_LABELS = {
  received: "Przyjęte",
  waiting_diagnostics: "Oczekuje na diagnostykę",
  diagnostics: "W diagnostyce",
  waiting_customer: "Oczekuje na decyzję klienta",
  waiting_parts: "Oczekuje na części",
  in_progress: "W realizacji",
  quality_check: "Kontrola jakości",
  ready_for_pickup: "Gotowe do odbioru",
  completed: "Wydane klientowi",
  cancelled: "Anulowane",
  uneconomical: "Naprawa nieopłacalna",
} as const;
export type OrderStatus = keyof typeof STATUS_LABELS;

export const PRIORITIES = [
  { value: "normal", label: "Normalny" },
  { value: "high", label: "Wysoki" },
  { value: "urgent", label: "Pilny" },
] as const;
export type Priority = (typeof PRIORITIES)[number]["value"];
export const priorityLabel = (value: Priority) =>
  PRIORITIES.find((item) => item.value === value)!.label;

const NEVER_OVERDUE: readonly OrderStatus[] = [
  "ready_for_pickup",
  "completed",
  "cancelled",
  "uneconomical",
];

/** D13. Daty w formacie `RRRR-MM-DD`. */
export const isOverdue = (due: string | null, status: OrderStatus, today: string) =>
  due !== null && due < today && !NEVER_OVERDUE.includes(status);

const warsawDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const todayInWarsaw = (now = new Date()) => warsawDay.format(now);

/** `2026-12-05` → `05.12.2026`. */
export const formatDay = (day: string) => day.split("-").reverse().join(".");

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

/** Przejścia ze specyfikacji; te same pilnuje `change_order_status` w bazie. */
export const NEXT: Record<OrderStatus, readonly OrderStatus[]> = {
  received: ["waiting_diagnostics", "cancelled"],
  waiting_diagnostics: ["diagnostics", "cancelled"],
  diagnostics: [
    "waiting_customer",
    "waiting_parts",
    "in_progress",
    "uneconomical",
    "quality_check",
    "cancelled",
  ],
  waiting_customer: ["in_progress", "uneconomical", "cancelled"],
  waiting_parts: ["in_progress", "cancelled"],
  in_progress: ["waiting_parts", "waiting_customer", "quality_check", "cancelled"],
  quality_check: ["in_progress", "ready_for_pickup", "cancelled"],
  ready_for_pickup: ["completed"],
  completed: [],
  cancelled: [],
  uneconomical: [],
};

/** Dlaczego któryś krok z danego statusu nie jest jeszcze dostępny. */
export const BLOCKED: Partial<Record<OrderStatus, string>> = {
  diagnostics: "Kontrola jakości po diagnostyce wymaga raportu bez usterki (P0.11).",
};

/** Kroki, które zamiast listy statusów robi osobny formularz. */
export const HINTS: Partial<Record<OrderStatus, string>> = {
  quality_check: "„Gotowe do odbioru” ustawia zaliczona kontrola jakości (formularz powyżej).",
  ready_for_pickup: "Zlecenie zamyka formularz „Wydanie sprzętu” (powyżej).",
};

export const offered = (from: OrderStatus) =>
  NEXT[from].filter(
    (to) =>
      to !== "ready_for_pickup" &&
      to !== "completed" &&
      !(from === "diagnostics" && to === "quality_check"),
  );

export const needsReason = (to: OrderStatus) => to === "waiting_customer" || to === "cancelled";

export const CLOSED: readonly OrderStatus[] = ["completed", "cancelled", "uneconomical"];

export const NEVER_OVERDUE: readonly OrderStatus[] = [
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

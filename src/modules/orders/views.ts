import type { OrderStatus } from "./status";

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

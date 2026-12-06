import type { OrderStatus } from "@/modules/orders/status";

export type CustomerMessage = {
  id: string;
  body: string;
  corrects_id: string | null;
  created_at: string;
  published_at: string | null;
  withdrawn_at: string | null;
};

export const MESSAGE_MAX = 600;

export type MessageState = "draft" | "published" | "withdrawn";

export const messageState = (message: CustomerMessage): MessageState =>
  message.withdrawn_at ? "withdrawn" : message.published_at ? "published" : "draft";

const active = (message: CustomerMessage) => message.withdrawn_at === null;

/**
 * Komunikaty widoczne na liście: niewycofane, bez szkiców zastąpionych nowszą poprawką.
 * Opublikowany komunikat z poprawką w szkicu zostaje na liście obok niej.
 */
export function liveMessages(messages: readonly CustomerMessage[]): CustomerMessage[] {
  return messages
    .filter(
      (message) =>
        active(message) &&
        !(
          message.published_at === null &&
          messages.some((other) => active(other) && other.corrects_id === message.id)
        ),
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

/** Opublikowane i niewycofane: tylko takie można wybrać na wydruk. */
export const publishedMessages = (messages: readonly CustomerMessage[]): CustomerMessage[] =>
  liveMessages(messages).filter((message) => message.published_at !== null);

/** D36: domyślny komunikat statusu; podpowiedź, nie zapis. */
export const STATUS_TEXTS: Record<OrderStatus, string> = {
  received: "Przyjęliśmy urządzenie do serwisu",
  waiting_diagnostics: "Urządzenie oczekuje na diagnostykę",
  diagnostics: "Trwa diagnostyka urządzenia",
  waiting_customer: "Oczekujemy na decyzję klienta",
  waiting_parts: "Oczekujemy na dostawę części",
  in_progress: "Urządzenie jest w trakcie naprawy",
  quality_check: "Trwa końcowa kontrola urządzenia",
  ready_for_pickup: "Urządzenie jest gotowe do odbioru",
  completed: "Urządzenie zostało wydane",
  cancelled: "Zlecenie zostało anulowane",
  uneconomical: "Naprawa jest nieopłacalna",
};

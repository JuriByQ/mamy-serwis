import { CLOSED, offered, type OrderStatus } from "./status";

export const STAGES: readonly { label: string; statuses: readonly OrderStatus[] }[] = [
  { label: "Przyjęte", statuses: ["received"] },
  { label: "Diagnoza", statuses: ["waiting_diagnostics", "diagnostics"] },
  { label: "Naprawa", statuses: ["waiting_customer", "waiting_parts", "in_progress"] },
  { label: "Kontrola", statuses: ["quality_check"] },
  { label: "Odbiór", statuses: ["ready_for_pickup", "completed"] },
];

/** `null`: anulowane i nieopłacalne nie mają etapu. */
export function stageIndex(status: OrderStatus): number | null {
  const index = STAGES.findIndex((stage) => stage.statuses.includes(status));
  return index < 0 ? null : index;
}

/** Ostatni raport diagnostyczny: brak, „nie stwierdzono usterki” albo inny. */
export type Report = "none" | "no_fault" | "other";
export type EntryForm = "praca" | "diagnoza" | "kontrola" | "wydanie";
export type OrderAction =
  | { kind: "status"; to: OrderStatus; label: string }
  | { kind: "form"; form: EntryForm; label: string }
  | { kind: "document"; label: string };

const LABELS: Partial<Record<OrderStatus, string>> = {
  waiting_diagnostics: "Przekaż do diagnostyki",
  diagnostics: "Rozpocznij diagnostykę",
  in_progress: "Rozpocznij naprawę",
  quality_check: "Przekaż do kontroli",
  waiting_parts: "Czekam na części",
  waiting_customer: "Czekam na decyzję klienta",
  uneconomical: "Naprawa nieopłacalna",
  cancelled: "Anuluj zlecenie",
};

/** Ten sam cel nazywa się inaczej zależnie od tego, skąd się do niego idzie. */
const FROM: Partial<Record<OrderStatus, Partial<Record<OrderStatus, string>>>> = {
  waiting_customer: { in_progress: "Klient się zgodził: napraw" },
  waiting_parts: { in_progress: "Części dotarły: napraw" },
  quality_check: { in_progress: "Wróć do naprawy" },
};

/** Kolejność w menu; reszta zachowuje kolejność z `NEXT`. */
const ORDER: readonly OrderStatus[] = ["waiting_parts", "waiting_customer", "in_progress"];
const rank = (status: OrderStatus) => (ORDER.indexOf(status) + 1 || ORDER.length + 1) - 1;

const form = (name: EntryForm, label: string): OrderAction => ({
  kind: "form",
  form: name,
  label,
});
const DIAGNOSE = form("diagnoza", "Dodaj diagnozę");

export function orderActions({
  status,
  report,
  released,
}: {
  status: OrderStatus;
  report: Report;
  released: boolean;
}): { primary: OrderAction; menu: OrderAction[] } {
  if (released || status === "completed") {
    return { primary: { kind: "document", label: "Drukuj dokument wydania" }, menu: [] };
  }
  const targets = [...offered(status, report === "no_fault")].sort((a, b) => rank(a) - rank(b));
  const moves: OrderAction[] = targets.map((to) => ({
    kind: "status",
    to,
    label: FROM[status]?.[to] ?? LABELS[to] ?? to,
  }));
  if (status === "cancelled" || status === "uneconomical") {
    return { primary: form("wydanie", "Zwróć sprzęt"), menu: moves };
  }
  if (status === "ready_for_pickup") {
    return { primary: form("wydanie", "Wydaj sprzęt"), menu: moves };
  }
  if (status === "quality_check") {
    return { primary: form("kontrola", "Wykonaj kontrolę"), menu: moves };
  }
  if (status === "diagnostics" && report === "none") {
    return { primary: DIAGNOSE, menu: moves };
  }
  // Pierwszy krok do przodu; po diagnozie „brak usterki” jest nim kontrola.
  const forward: Partial<Record<OrderStatus, OrderStatus>> = {
    received: "waiting_diagnostics",
    waiting_diagnostics: "diagnostics",
    diagnostics: report === "no_fault" ? "quality_check" : "in_progress",
    waiting_customer: "in_progress",
    waiting_parts: "in_progress",
    in_progress: "quality_check",
  };
  const index = moves.findIndex((move) => move.kind === "status" && move.to === forward[status]);
  const [primary] = moves.splice(index, 1);
  return { primary: primary!, menu: status === "diagnostics" ? [...moves, DIAGNOSE] : moves };
}

/** Formularz z adresu, o ile status na niego pozwala. */
export function visibleForm(
  value: unknown,
  status: OrderStatus,
  released: boolean,
): EntryForm | null {
  if (value === "praca" || value === "diagnoza") return CLOSED.includes(status) ? null : value;
  if (value === "kontrola") return status === "quality_check" ? value : null;
  if (value !== "wydanie") return null;
  const { primary } = orderActions({ status, report: "none", released });
  return primary.kind === "form" && primary.form === "wydanie" ? value : null;
}

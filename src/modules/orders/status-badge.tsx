import { STATUS_LABELS, type OrderStatus } from "./status";
import { statusTone } from "./views";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`sd-tag sd-tag-${statusTone(status)}`}>{STATUS_LABELS[status]}</span>;
}

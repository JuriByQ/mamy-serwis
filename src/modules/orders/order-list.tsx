import Link from "next/link";
import { extraPhone } from "@/modules/customers/display-name";
import { DEVICE_TYPES } from "@/modules/devices/options";
import { LIST_LIMIT, type OrderRow } from "./list";
import { formatDay, isOverdue, priorityLabel, STATUS_LABELS, todayInWarsaw } from "./status";

const badge = "rounded-md border px-2 py-0.5 text-xs";

export function OrderList({
  orders,
  limit = LIST_LIMIT,
  tab,
}: {
  orders: OrderRow[];
  limit?: number;
  /** Zakładka zlecenia, którą otwiera odnośnik. */
  tab?: string;
}) {
  if (orders.length === 0) return <p className="text-muted-foreground mt-3">Brak zleceń.</p>;
  const today = todayInWarsaw();

  return (
    <>
      <ul className="mt-3 divide-y rounded-md border">
        {orders.map((order) => (
          <li key={order.id} className="space-y-1 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/zlecenia/${order.id}${tab ? `?zakladka=${tab}` : ""}`}
                className="font-semibold break-all underline"
              >
                {order.order_number}
              </Link>
              <span className={badge}>{STATUS_LABELS[order.status]}</span>
              {order.priority !== "normal" && (
                <span className={badge}>{priorityLabel(order.priority)}</span>
              )}
              {isOverdue(order.due_date, order.status, today) && (
                <span className={`${badge} border-destructive text-destructive`}>
                  Przeterminowane
                </span>
              )}
            </div>
            <p className="break-words">
              {order.customer_name}
              {extraPhone(order.customer_name, order.phone) && ` (${order.phone})`} ·{" "}
              {DEVICE_TYPES.find((item) => item.value === order.device_type)?.label}{" "}
              {order.device_name}
            </p>
            <p className="text-muted-foreground">
              {order.technician_name ?? "Nieprzypisany"}
              {order.due_date && ` · termin ${formatDay(order.due_date)}`}
            </p>
          </li>
        ))}
      </ul>
      {orders.length === limit && (
        <p className="text-muted-foreground mt-2 text-sm">
          Pokazano pierwsze {limit} pozycji. Zawęź wyszukiwanie.
        </p>
      )}
    </>
  );
}

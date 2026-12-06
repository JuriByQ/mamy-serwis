import Link from "next/link";
import { extraPhone } from "@/modules/customers/display-name";
import { DEVICE_TYPES } from "@/modules/devices/options";
import { LIST_LIMIT, type OrderRow } from "./list";
import { formatDay, isOverdue, priorityLabel, todayInWarsaw } from "./status";
import { StatusBadge } from "./status-badge";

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
      <ul className="sd-card mt-3 !px-5 !py-1">
        {orders.map((order) => {
          const device = DEVICE_TYPES.find((item) => item.value === order.device_type)?.label;
          return (
            <li
              key={order.id}
              className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 border-t py-3 first:border-t-0 sm:grid-cols-[70px_minmax(0,1fr)_auto]"
            >
              <b aria-hidden className="hidden sm:block">
                {order.order_number.split("/").at(-1)}
              </b>
              <div className="min-w-0">
                <p className="break-words">
                  {device} {order.device_name} · {order.customer_name}
                  {extraPhone(order.customer_name, order.phone) && ` (${order.phone})`}
                </p>
                <p className="text-muted-foreground text-[12.5px] break-all">
                  {/* Odnośnik rozciąga się na cały wiersz. */}
                  <Link
                    href={`/zlecenia/${order.id}${tab ? `?zakladka=${tab}` : ""}`}
                    className="underline after:absolute after:inset-0"
                  >
                    {order.order_number}
                  </Link>
                  {" · "}
                  {order.technician_name ?? "Nieprzypisany"}
                  {order.due_date && ` · termin ${formatDay(order.due_date)}`}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusBadge status={order.status} />
                {order.priority !== "normal" && (
                  <span className="sd-tag sd-tag-amber">{priorityLabel(order.priority)}</span>
                )}
                {isOverdue(order.due_date, order.status, today) && (
                  <span className="sd-tag sd-tag-red">Przeterminowane</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {orders.length === limit && (
        <p className="text-muted-foreground mt-2 text-sm">
          Pokazano pierwsze {limit} pozycji. Zawęź wyszukiwanie.
        </p>
      )}
    </>
  );
}

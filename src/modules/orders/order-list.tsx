import Link from "next/link";
import { extraPhone } from "@/modules/customers/display-name";
import { deviceLabel } from "@/modules/devices/options";
import type { FeedFilter } from "./feed";
import { LIST_LIMIT, type OrderRow } from "./list";
import { formatDay, isOverdue, priorityLabel, todayInWarsaw } from "./status";
import { StatusBadge } from "./status-badge";

export function OrderList({
  orders,
  limit = LIST_LIMIT,
  filter,
}: {
  orders: OrderRow[];
  limit?: number;
  /** Filtr „Przebiegu”, z którym otwiera się zlecenie. */
  filter?: FeedFilter;
}) {
  if (orders.length === 0) return <p className="text-muted-foreground mt-3">Brak zleceń.</p>;
  const today = todayInWarsaw();

  return (
    <>
      <ul className="sd-card mt-3 !px-5 !py-1">
        {orders.map((order) => {
          return (
            <li
              key={order.id}
              className="relative grid items-center gap-x-3.5 gap-y-1.5 border-t py-3 first:border-t-0 sm:grid-cols-[70px_minmax(0,1fr)_auto]"
            >
              <b aria-hidden className="hidden sm:block">
                {order.order_number.split("/").at(-1)}
              </b>
              <div className="min-w-0">
                <p className="break-words">
                  {deviceLabel(order.device_type, order.device_name)} · {order.customer_name}
                  {extraPhone(order.customer_name, order.phone) && ` (${order.phone})`}
                </p>
                <p className="text-muted-foreground text-[12.5px] break-words">
                  {/* Odnośnik rozciąga się na cały wiersz. */}
                  <Link
                    href={`/zlecenia/${order.id}${filter ? `?filtr=${filter}` : ""}`}
                    className="block break-all underline after:absolute after:inset-0 sm:inline"
                  >
                    {order.order_number}
                  </Link>
                  <span className="hidden sm:inline">{" · "}</span>
                  {order.technician_name ?? "Nieprzypisany"}
                  {order.due_date && ` · termin ${formatDay(order.due_date)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 sm:justify-end">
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

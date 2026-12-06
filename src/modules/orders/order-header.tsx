import Link from "next/link";
import { displayName, extraPhone } from "@/modules/customers/display-name";
import { deviceTitle } from "@/modules/devices/title";
import { slaBadge, type OrderTimes } from "@/modules/sla/sla";
import { BackLink } from "./back-link";
import type { Order } from "./queries";
import { isOverdue, priorityLabel, todayInWarsaw } from "./status";
import { StatusBadge } from "./status-badge";

const received = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Warsaw",
});

export function OrderHeader({ order, times }: { order: Order; times?: OrderTimes | null }) {
  const sla = slaBadge(times ?? null);
  const name = displayName(order.customers);
  const phone = extraPhone(name, order.customers.phone);
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <p className="text-muted-foreground text-[12.5px]">
          <BackLink />
          {" · zlecenie "}
          <span data-testid="order-number" className="break-all">
            {order.order_number}
          </span>
        </p>
        <h1 className="text-[23px] break-words">
          {deviceTitle(order.devices)} · {name}
        </h1>
        <p className="text-muted-foreground flex flex-wrap gap-x-3">
          <Link href={`/klienci/${order.customers.id}`} className="break-all underline">
            {name}
          </Link>
          {phone && <span>{phone}</span>}
          <span>przyjęto {received.format(new Date(order.received_at))}</span>
        </p>
      </div>
      <p className="flex flex-wrap items-center gap-1.5">
        <span data-testid="order-status">
          <StatusBadge status={order.status} />
        </span>
        {order.priority !== "normal" && (
          <span className="sd-tag sd-tag-amber">{priorityLabel(order.priority)}</span>
        )}
        {isOverdue(order.due_date, order.status, todayInWarsaw()) && (
          <span className="sd-tag sd-tag-red">Przeterminowane</span>
        )}
        {sla && (
          <span data-testid="order-sla" className={`sd-tag sd-tag-${sla.tone}`}>
            {sla.text}
          </span>
        )}
      </p>
    </header>
  );
}

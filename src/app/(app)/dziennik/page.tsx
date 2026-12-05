import type { Metadata } from "next";
import Link from "next/link";
import { formatMoment } from "@/modules/documents/describe";
import { listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";
import { STATUS_LABELS } from "@/modules/orders/status";
import { ACTIVITIES, formatMinutes } from "@/modules/work-logs/activities";
import { listWorkLogs, WORK_LOG_LIMIT } from "@/modules/work-logs/queries";

export const metadata: Metadata = { title: "Dziennik pracy" };

const LIMIT = 500;

export default async function WorkLogsPage() {
  const [logs, orders] = await Promise.all([
    listWorkLogs(),
    listOrders({ q: "", status: "in_progress" }, { queue: true, limit: LIMIT }),
  ]);
  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Dziennik pracy</h1>
      <section aria-labelledby="in-progress-heading">
        <h2 id="in-progress-heading" className="text-lg font-semibold">
          {STATUS_LABELS.in_progress}
        </h2>
        <OrderList orders={orders} limit={LIMIT} tab="dziennik" />
      </section>
      <h2 className="text-lg font-semibold">Ostatnie wpisy</h2>
      {logs.length === 0 ? (
        <p className="text-muted-foreground">
          Nie ma jeszcze wpisów. Wpis dodajesz na ekranie zlecenia, w zakładce „Dziennik pracy”.
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {logs.map((log) => (
            <li key={log.id} className="space-y-1 px-4 py-3 text-sm">
              <Link
                href={`/zlecenia/${log.service_orders.id}?zakladka=dziennik`}
                className="font-semibold break-all underline"
              >
                {log.service_orders.order_number}
              </Link>
              <p>
                {ACTIVITIES[log.activity]}
                {log.minutes !== null && ` · ${formatMinutes(log.minutes)}`} · {log.employees.name}{" "}
                · {formatMoment(log.created_at)}
              </p>
              <p className="text-muted-foreground line-clamp-2 break-words">{log.description}</p>
            </li>
          ))}
        </ul>
      )}
      {logs.length === WORK_LOG_LIMIT && (
        <p className="text-muted-foreground text-sm">
          Pokazano {WORK_LOG_LIMIT} najnowszych. Starsze znajdziesz na ekranie zlecenia.
        </p>
      )}
    </section>
  );
}

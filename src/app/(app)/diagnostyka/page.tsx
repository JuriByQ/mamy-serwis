import type { Metadata } from "next";
import Link from "next/link";
import { listReports, REPORT_LIMIT } from "@/modules/diagnostics/queries";
import { RESULTS } from "@/modules/diagnostics/results";
import { formatMoment } from "@/modules/documents/describe";
import { listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";
import { STATUS_LABELS } from "@/modules/orders/status";

export const metadata: Metadata = { title: "Diagnostyka" };

const LIMIT = 500;
const QUEUES = [
  { status: "diagnostics", title: STATUS_LABELS.diagnostics },
  { status: "waiting_diagnostics", title: "Oczekujące na diagnostykę" },
] as const;

export default async function DiagnosticsPage() {
  const [reports, ...queues] = await Promise.all([
    listReports(),
    ...QUEUES.map(({ status }) => listOrders({ q: "", status }, { queue: true, limit: LIMIT })),
  ]);
  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Diagnostyka</h1>
      {QUEUES.map(({ status, title }, index) => (
        <section key={status} aria-labelledby={`queue-${status}`}>
          <h2 id={`queue-${status}`} className="text-lg font-semibold">
            {title}
          </h2>
          <OrderList orders={queues[index]!} limit={LIMIT} tab="diagnostyka" />
        </section>
      ))}
      <h2 className="text-lg font-semibold">Ostatnie raporty</h2>
      {reports.length === 0 ? (
        <p className="text-muted-foreground">
          Nie ma jeszcze raportów. Raport dodajesz na ekranie zlecenia, w zakładce „Diagnostyka”.
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {reports.map((report) => (
            <li key={report.id} className="space-y-1 px-4 py-3 text-sm">
              <Link
                href={`/zlecenia/${report.service_orders.id}?zakladka=diagnostyka`}
                className="font-semibold break-all underline"
              >
                {report.service_orders.order_number}
              </Link>
              <p>
                {RESULTS[report.result]} · {report.employees.name} ·{" "}
                {formatMoment(report.created_at)}
              </p>
              {report.findings && (
                <p className="text-muted-foreground line-clamp-2 break-words">{report.findings}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {reports.length === REPORT_LIMIT && (
        <p className="text-muted-foreground text-sm">
          Pokazano {REPORT_LIMIT} najnowszych. Starsze znajdziesz na ekranie zlecenia.
        </p>
      )}
    </section>
  );
}

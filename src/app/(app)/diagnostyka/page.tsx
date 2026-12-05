import type { Metadata } from "next";
import Link from "next/link";
import { listReports, REPORT_LIMIT } from "@/modules/diagnostics/queries";
import { RESULTS } from "@/modules/diagnostics/results";
import { formatMoment } from "@/modules/documents/describe";

export const metadata: Metadata = { title: "Diagnostyka" };

export default async function DiagnosticsPage() {
  const reports = await listReports();
  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Diagnostyka</h1>
      <p className="flex flex-wrap gap-4 text-sm">
        <Link href="/zlecenia?status=waiting_diagnostics" className="underline">
          Oczekujące na diagnostykę
        </Link>
        <Link href="/zlecenia?status=diagnostics" className="underline">
          W diagnostyce
        </Link>
      </p>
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

import { formatMoment } from "@/modules/documents/describe";
import { describeReport, RESULTS, type Report } from "./results";

/** Raporty od najnowszego. */
export function ReportList({ reports }: { reports: Report[] }) {
  const corrected = new Set(reports.map((report) => report.corrects_id));
  return (
    <section className="space-y-3" aria-labelledby="reports-heading">
      <h2 id="reports-heading" className="font-semibold">
        Raporty
      </h2>
      {reports.length === 0 && (
        <p className="text-muted-foreground text-sm">Nie ma jeszcze raportów.</p>
      )}
      {reports.map((report) => (
        <article key={report.id} className="space-y-1 rounded-md border p-4 text-sm">
          <h3 className="font-semibold">{RESULTS[report.result]}</h3>
          <p className="text-muted-foreground">
            {formatMoment(report.created_at)} · {report.employees.name}
          </p>
          {report.corrects_id && <p>Korekta poprzedniego raportu</p>}
          {corrected.has(report.id) && (
            <p className="text-muted-foreground">Poprawiony nowszym wpisem</p>
          )}
          <dl className="space-y-1">
            {describeReport(report).map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-words whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
    </section>
  );
}

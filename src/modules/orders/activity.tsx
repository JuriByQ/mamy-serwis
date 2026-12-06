import Link from "next/link";
import { listReports, REPORT_LIMIT } from "@/modules/diagnostics/queries";
import { RESULTS } from "@/modules/diagnostics/results";
import { formatMoment } from "@/modules/documents/describe";
import { DocumentList } from "@/modules/documents/document-list";
import { DOCUMENT_LIMIT, listDocuments } from "@/modules/documents/queries";
import { ACTIVITIES, formatMinutes } from "@/modules/work-logs/activities";
import { listWorkLogs, WORK_LOG_LIMIT } from "@/modules/work-logs/queries";
import type { FeedFilter } from "./feed";
import type { ActivityKind } from "./views";

function Limit({ count, limit }: { count: number; limit: number }) {
  if (count !== limit) return null;
  return (
    <p className="text-muted-foreground mt-2 text-sm">
      Pokazano {limit} najnowszych. Starsze znajdziesz na ekranie zlecenia.
    </p>
  );
}

function Entry({
  order,
  filter,
  title,
  text,
}: {
  order: { id: string; order_number: string };
  filter: FeedFilter;
  title: string;
  text?: string | null;
}) {
  return (
    <li className="space-y-1 border-t py-3 first:border-t-0">
      <Link
        href={`/zlecenia/${order.id}?filtr=${filter}`}
        className="font-semibold break-all underline"
      >
        {order.order_number}
      </Link>
      <p>{title}</p>
      {text && <p className="text-muted-foreground line-clamp-2 break-words">{text}</p>}
    </li>
  );
}

async function Reports() {
  const reports = await listReports();
  if (reports.length === 0) {
    return (
      <p className="text-muted-foreground">
        Nie ma jeszcze raportów. Raport dodajesz na ekranie zlecenia.
      </p>
    );
  }
  return (
    <>
      <ul className="sd-card !py-1">
        {reports.map((report) => (
          <Entry
            key={report.id}
            order={report.service_orders}
            filter="diagnozy"
            title={`${RESULTS[report.result]} · ${report.employees.name} · ${formatMoment(report.created_at)}`}
            text={report.findings}
          />
        ))}
      </ul>
      <Limit count={reports.length} limit={REPORT_LIMIT} />
    </>
  );
}

async function WorkLogs() {
  const logs = await listWorkLogs();
  if (logs.length === 0) {
    return (
      <p className="text-muted-foreground">
        Nie ma jeszcze wpisów. Wpis dodajesz na ekranie zlecenia.
      </p>
    );
  }
  return (
    <>
      <ul className="sd-card !py-1">
        {logs.map((log) => (
          <Entry
            key={log.id}
            order={log.service_orders}
            filter="prace"
            title={[
              ACTIVITIES[log.activity],
              log.minutes === null ? "" : formatMinutes(log.minutes),
              log.employees.name,
              formatMoment(log.created_at),
            ]
              .filter(Boolean)
              .join(" · ")}
            text={log.description}
          />
        ))}
      </ul>
      <Limit count={logs.length} limit={WORK_LOG_LIMIT} />
    </>
  );
}

async function Documents() {
  const documents = await listDocuments();
  return (
    <>
      <div className="bg-card rounded-[14px]">
        <DocumentList
          documents={documents.map((document) => ({
            ...document,
            order_number: document.service_orders.order_number,
          }))}
        />
      </div>
      <Limit count={documents.length} limit={DOCUMENT_LIMIT} />
    </>
  );
}

/** Ostatnie raporty, wpisy i dokumenty ze wszystkich zleceń. */
export function Activity({ kind }: { kind: ActivityKind }) {
  if (kind === "prace") return <WorkLogs />;
  if (kind === "dokumenty") return <Documents />;
  return <Reports />;
}

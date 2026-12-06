import Link from "next/link";
import { describeReport } from "@/modules/diagnostics/results";
import { formatMoment } from "@/modules/documents/describe";
import { currentLogs } from "@/modules/work-logs/activities";
import { AddEntry } from "./add-entry";
import { feed, FEED_FILTERS, type FeedFilter } from "./feed";
import type { Order } from "./queries";
import { CLOSED } from "./status";
import type { TimelineEvent } from "./timeline";

function Event({
  order,
  event,
  correctable,
}: {
  order: Order;
  event: TimelineEvent;
  correctable: Set<string>;
}) {
  const report =
    event.kind === "diagnosis"
      ? order.diagnostics.find((item) => item.id === event.sourceId)
      : undefined;
  const log =
    event.kind === "work" ? order.work_logs.find((item) => item.id === event.sourceId) : undefined;
  const entry = report ?? log;
  const list: { id: string; corrects_id: string | null }[] = report
    ? order.diagnostics
    : order.work_logs;
  const form = report ? "diagnoza" : "praca";

  return (
    <li className="space-y-1 border-t py-3 text-sm break-words first:border-t-0">
      <span className="text-muted-foreground block text-[12.5px]">{formatMoment(event.at)}</span>
      {event.kind === "document" ? (
        <Link
          href={`/dokumenty/${event.sourceId}`}
          className="inline-flex min-h-11 items-center underline"
        >
          {event.title}
        </Link>
      ) : (
        <p className="font-medium">{event.title}</p>
      )}
      {entry?.corrects_id && (
        <p>{report ? "Korekta poprzedniego raportu" : "Korekta wcześniejszego wpisu"}</p>
      )}
      {entry && list.some((item) => item.corrects_id === entry.id) && (
        <p className="text-muted-foreground">Poprawiony nowszym wpisem</p>
      )}
      {report ? (
        <dl className="space-y-1">
          {describeReport(report).map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        event.detail && <p className="text-muted-foreground whitespace-pre-wrap">{event.detail}</p>
      )}
      {entry && correctable.has(entry.id) && (
        <Link
          href={`/zlecenia/${order.id}?formularz=${form}&popraw=${entry.id}#formularz`}
          className="inline-flex min-h-11 items-center underline"
        >
          Popraw
        </Link>
      )}
    </li>
  );
}

/** Jedna oś zlecenia z pełną treścią wpisów. */
export function Feed({
  order,
  filter,
  oldestFirst,
}: {
  order: Order;
  filter?: FeedFilter;
  oldestFirst: boolean;
}) {
  const events = feed(order, { filter, oldestFirst });
  const open = !CLOSED.includes(order.status);
  // Poprawia się ostatni raport i każdy wpis bez nowszej korekty.
  const correctable = new Set(
    open
      ? [...order.diagnostics.slice(0, 1), ...currentLogs(order.work_logs)].map((item) => item.id)
      : [],
  );
  const href = (next: FeedFilter | undefined, oldest: boolean) => {
    const query = new URLSearchParams();
    if (next) query.set("filtr", next);
    if (oldest) query.set("kolejnosc", "najstarsze");
    return `/zlecenia/${order.id}${query.size ? `?${query}` : ""}`;
  };
  const filters: [FeedFilter | undefined, string][] = [
    [undefined, "Wszystko"],
    ...(Object.entries(FEED_FILTERS) as [FeedFilter, string][]),
  ];

  return (
    <section aria-labelledby="feed" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="feed" className="text-muted-foreground text-[13px] font-semibold">
          Przebieg
        </h2>
        {open && <AddEntry orderId={order.id} />}
      </div>
      <nav aria-label="Filtr przebiegu" className="flex flex-wrap gap-1.5">
        {filters.map(([key, label]) => (
          <Link
            key={label}
            href={href(key, oldestFirst)}
            scroll={false}
            aria-current={key === filter ? "true" : undefined}
            className="sd-chip"
          >
            {label}
          </Link>
        ))}
        <Link
          href={href(filter, !oldestFirst)}
          scroll={false}
          aria-current={oldestFirst ? "true" : undefined}
          className="sd-chip sm:ml-auto"
        >
          Od najstarszego
        </Link>
      </nav>
      {events.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nie ma jeszcze takich wpisów.</p>
      ) : (
        <ol className="sd-card !py-1">
          {events.map((event) => (
            <Event key={event.key} order={order} event={event} correctable={correctable} />
          ))}
        </ol>
      )}
    </section>
  );
}

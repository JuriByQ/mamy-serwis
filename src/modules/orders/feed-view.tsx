import Link from "next/link";
import { cn } from "@/lib/utils";
import { describeReport } from "@/modules/diagnostics/results";
import { currentLogs } from "@/modules/work-logs/activities";
import type { SessionRow } from "@/modules/work-logs/sessions";
import { feed, FEED_FILTERS, type FeedFilter } from "./feed";
import { feedMoment } from "./feed-moment";
import type { Order } from "./queries";
import { CLOSED } from "./status";
import type { EventKind, TimelineEvent } from "./timeline";

const DOTS: Partial<Record<EventKind, string>> = {
  diagnosis: "bg-tone-amber-foreground",
  work: "bg-primary",
  quality: "bg-tone-green-foreground",
  release: "bg-tone-green-foreground",
};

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
    <li className="grid grid-cols-[8px_minmax(0,1fr)] gap-x-3 border-t py-3 text-sm break-words sm:grid-cols-[96px_8px_minmax(0,1fr)]">
      <span className="text-muted-foreground text-[12.5px] max-sm:col-start-2 max-sm:row-start-2">
        {feedMoment(event.at)}
      </span>
      <span
        aria-hidden
        className={cn(
          "mt-1.5 size-2 rounded-full max-sm:col-start-1 max-sm:row-start-1",
          DOTS[event.kind] ?? "bg-border",
        )}
      />
      <div className="min-w-0 space-y-1 max-sm:col-start-2 max-sm:row-start-1">
        {event.kind === "document" ? (
          <Link
            href={`/dokumenty/${event.sourceId}`}
            className="text-primary underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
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
          event.detail && (
            <p className="text-muted-foreground whitespace-pre-wrap">{event.detail}</p>
          )
        )}
        {entry && correctable.has(entry.id) && (
          <Link
            href={`/zlecenia/${order.id}?formularz=${form}&popraw=${entry.id}#formularz`}
            className="text-primary inline-block underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
          >
            Popraw
          </Link>
        )}
      </div>
    </li>
  );
}

/** Jedna oś zlecenia z pełną treścią wpisów. */
export function Feed({
  order,
  sessions = [],
  filter,
  oldestFirst,
}: {
  order: Order;
  sessions?: SessionRow[];
  filter?: FeedFilter;
  oldestFirst: boolean;
}) {
  const events = feed({ ...order, work_sessions: sessions }, { filter, oldestFirst });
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
    <section aria-labelledby="feed" className="sd-card space-y-2 !pb-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="feed" className="font-semibold">
          Przebieg
        </h2>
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
            className="sd-chip"
          >
            Od najstarszego
          </Link>
        </nav>
      </div>
      {events.length === 0 ? (
        <p className="text-muted-foreground border-t py-3 text-sm">Nie ma jeszcze takich wpisów.</p>
      ) : (
        <ol>
          {events.map((event) => (
            <Event key={event.key} order={order} event={event} correctable={correctable} />
          ))}
        </ol>
      )}
    </section>
  );
}

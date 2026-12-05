import { formatMoment } from "@/modules/documents/describe";
import { ACTIVITIES, formatMinutes, type WorkLog } from "./activities";

/** Wpisy od najnowszego. */
export function WorkLogList({ logs }: { logs: WorkLog[] }) {
  const corrected = new Set(logs.map((log) => log.corrects_id));
  return (
    <section className="space-y-3" aria-labelledby="logs-heading">
      <h2 id="logs-heading" className="font-semibold">
        Wpisy
      </h2>
      {logs.length === 0 && <p className="text-muted-foreground text-sm">Nie ma jeszcze wpisów.</p>}
      {logs.map((log) => (
        <article key={log.id} className="space-y-1 rounded-md border p-4 text-sm">
          <h3 className="font-semibold">
            {ACTIVITIES[log.activity]}
            {log.minutes !== null && ` · ${formatMinutes(log.minutes)}`}
          </h3>
          <p className="text-muted-foreground">
            {formatMoment(log.created_at)} · {log.employees.name}
          </p>
          {log.corrects_id && <p>Korekta wcześniejszego wpisu</p>}
          {corrected.has(log.id) && (
            <p className="text-muted-foreground">Poprawiony nowszym wpisem</p>
          )}
          <p className="break-words whitespace-pre-wrap">{log.description}</p>
        </article>
      ))}
    </section>
  );
}

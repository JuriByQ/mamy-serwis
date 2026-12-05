import type { Order } from "./queries";
import { STATUS_LABELS } from "./status";

const moment = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});
const at = (value: string) => moment.format(new Date(value));

export function History({ order }: { order: Order }) {
  return (
    <div className="space-y-4">
      <section aria-labelledby="status-history" className="rounded-md border p-4">
        <h2 id="status-history" className="font-semibold">
          Historia statusów
        </h2>
        <ol className="mt-2 space-y-2 text-sm">
          {order.order_status_history.map((entry) => (
            <li key={entry.id}>
              <span className="text-muted-foreground">{at(entry.created_at)}: </span>
              {entry.from_status ? `${STATUS_LABELS[entry.from_status]} → ` : ""}
              {STATUS_LABELS[entry.to_status]}
              {entry.reason && <p className="break-words whitespace-pre-wrap">{entry.reason}</p>}
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="assignment-history" className="rounded-md border p-4">
        <h2 id="assignment-history" className="font-semibold">
          Historia techników
        </h2>
        {order.order_assignments.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">Nikt nie był jeszcze przypisany.</p>
        ) : (
          <ol className="mt-2 space-y-2 text-sm">
            {order.order_assignments.map((entry) => (
              <li key={entry.id}>
                {entry.employees.name}: od {at(entry.assigned_at)}
                {entry.unassigned_at ? ` do ${at(entry.unassigned_at)}` : " (obecnie)"}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

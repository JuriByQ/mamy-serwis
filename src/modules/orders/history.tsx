import type { Order } from "./queries";
import { timeline } from "./timeline";

const moment = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});

export function History({ order }: { order: Order }) {
  return (
    <section aria-labelledby="order-history" className="rounded-md border p-4">
      <h2 id="order-history" className="font-semibold">
        Historia zlecenia
      </h2>
      <ol className="mt-2 space-y-3 text-sm">
        {timeline(order).map((event) => (
          <li key={event.key} className="break-words">
            <span className="text-muted-foreground block">{moment.format(new Date(event.at))}</span>
            {event.title}
            {event.detail && (
              <p className="text-muted-foreground whitespace-pre-wrap">{event.detail}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

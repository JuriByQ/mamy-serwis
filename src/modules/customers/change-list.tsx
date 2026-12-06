import type { customerChanges } from "./changes";

const moment = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});

export function ChangeList({ changes }: { changes: ReturnType<typeof customerChanges> }) {
  return (
    <section aria-labelledby="customer-changes" className="mt-8 max-w-2xl rounded-md border p-4">
      <h2 id="customer-changes" className="font-semibold">
        Historia zmian
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Które pola i kiedy zmieniono. Poprzednich wartości nie przechowujemy.
      </p>
      <ol className="mt-2 space-y-2 text-sm">
        {changes.map((change) => (
          <li key={change.id}>
            <span className="text-muted-foreground">{moment.format(new Date(change.at))}: </span>
            {change.text}
          </li>
        ))}
      </ol>
    </section>
  );
}

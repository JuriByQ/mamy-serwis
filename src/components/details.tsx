export type Section = { title: string; rows: [string, string][] };

export function Details({ sections }: { sections: Section[] }) {
  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <section key={section.title} className="bg-card rounded-xl border p-4">
          <h3 className="font-semibold">{section.title}</h3>
          <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
            {section.rows.map(([label, value], index) => (
              <div key={`${label}-${index}`} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-words whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

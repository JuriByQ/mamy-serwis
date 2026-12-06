import { describeDocument, formatMoment, NOTES_TITLE } from "./describe";
import type { StoredDocument } from "./queries";

/** Kartka A4. Wszystko poza numerem wersji pochodzi z zapisanej kopii danych. */
export function Sheet({ document }: { document: StoredDocument }) {
  const { snapshot } = document;
  const { title, sections, signatures } = describeDocument(document.type, snapshot);
  return (
    <article className="max-w-[190mm] rounded-md border bg-white p-6 text-sm text-black print:max-w-none print:border-0 print:p-0 print:text-[10pt] print:leading-snug">
      <header className="border-b border-black pb-2">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="font-medium break-all">Zlecenie {snapshot.order_number}</p>
      </header>
      {sections.map((section) => (
        // Długa notatka może przejść na kolejne strony; reszta sekcji trzyma się razem.
        <section
          key={section.title}
          className={section.title === NOTES_TITLE ? "mt-3" : "mt-3 break-inside-avoid"}
        >
          <h2 className="font-semibold">{section.title}</h2>
          <dl className="mt-1 grid grid-cols-[12rem_1fr] gap-x-3">
            {section.rows.map(([label, value], index) => (
              <div key={`${label}-${index}`} className="contents">
                <dt className="text-neutral-600">{label}</dt>
                <dd className="break-words whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <div className="mt-14 grid break-inside-avoid grid-cols-2 gap-10">
        {signatures.map((signature) => (
          <p key={signature} className="border-t border-black pt-1 text-center text-xs">
            {signature}
          </p>
        ))}
      </div>
      <p className="mt-6 text-xs text-neutral-600">
        Wersja {document.version} · wystawiono {formatMoment(document.created_at)}
      </p>
    </article>
  );
}

import Link from "next/link";
import { DOCUMENT_TITLES, formatMoment, type DocumentType } from "./describe";

type Item = {
  id: string;
  type: DocumentType;
  version: number;
  created_at: string;
  order_number?: string;
};

export function DocumentList({ documents }: { documents: Item[] }) {
  if (documents.length === 0) {
    return <p className="text-muted-foreground">Nie ma jeszcze dokumentów.</p>;
  }
  return (
    <ul className="bg-card divide-y rounded-xl border">
      {documents.map((document) => (
        <li key={document.id}>
          <Link
            href={`/dokumenty/${document.id}`}
            className="hover:bg-muted flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm"
          >
            <span className="font-medium">
              {DOCUMENT_TITLES[document.type]}, wersja {document.version}
            </span>
            <span className="text-muted-foreground break-all">
              {document.order_number} {formatMoment(document.created_at)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

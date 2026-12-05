import type { Metadata } from "next";
import { DocumentList } from "@/modules/documents/document-list";
import { DOCUMENT_LIMIT, listDocuments } from "@/modules/documents/queries";

export const metadata: Metadata = { title: "Dokumenty" };

export default async function DocumentsPage() {
  const documents = await listDocuments();
  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Dokumenty</h1>
      <DocumentList
        documents={documents.map((document) => ({
          ...document,
          order_number: document.service_orders.order_number,
        }))}
      />
      {documents.length === DOCUMENT_LIMIT && (
        <p className="text-muted-foreground text-sm">
          Pokazano {DOCUMENT_LIMIT} najnowszych. Starsze znajdziesz na ekranie zlecenia.
        </p>
      )}
    </section>
  );
}

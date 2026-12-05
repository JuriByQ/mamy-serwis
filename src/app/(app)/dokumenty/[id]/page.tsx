import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/modules/documents/print-button";
import { getDocument } from "@/modules/documents/queries";
import { Sheet } from "@/modules/documents/sheet";

export const metadata: Metadata = { title: "Dokument" };

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const document = await getDocument(id);
  if (!document) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 print:hidden">
        <PrintButton />
        <Link href={`/zlecenia/${document.service_orders.id}`} className="text-sm underline">
          Wróć do zlecenia
        </Link>
      </div>
      <Sheet document={document} />
    </div>
  );
}

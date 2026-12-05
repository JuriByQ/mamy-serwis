import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Dokumenty" };

export default function DocumentsPage() {
  return <ModulePlaceholder title="Dokumenty" stage="P0.10" />;
}

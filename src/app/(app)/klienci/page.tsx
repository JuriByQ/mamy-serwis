import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Baza klientów" };

export default function CustomersPage() {
  return <ModulePlaceholder title="Baza klientów" stage="P0.5" />;
}

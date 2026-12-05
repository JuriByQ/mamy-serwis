import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Wszystkie zlecenia" };

export default function OrdersPage() {
  return <ModulePlaceholder title="Wszystkie zlecenia" stage="P0.9" />;
}

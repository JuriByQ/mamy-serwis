import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Nowe zlecenie" };

export default function NewOrderPage() {
  return <ModulePlaceholder title="Nowe zlecenie" stage="P0.8" />;
}

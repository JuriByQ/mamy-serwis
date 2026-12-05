import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Diagnostyka" };

export default function DiagnosticsPage() {
  return <ModulePlaceholder title="Diagnostyka" stage="P0.11" />;
}

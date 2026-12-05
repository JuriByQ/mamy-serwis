import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Dziennik pracy" };

export default function WorkLogsPage() {
  return <ModulePlaceholder title="Dziennik pracy" stage="P0.12" />;
}

import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Nieprzypisane" };

export default function UnassignedPage() {
  return <ModulePlaceholder title="Nieprzypisane" stage="P0.9" />;
}

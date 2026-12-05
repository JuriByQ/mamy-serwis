import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Kolejki techników" };

export default function QueuesPage() {
  return <ModulePlaceholder title="Kolejki techników" stage="P0.9" />;
}

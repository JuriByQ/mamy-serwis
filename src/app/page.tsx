import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: { absolute: "Dashboard | ServiceDesk" } };

export default function DashboardPage() {
  return <ModulePlaceholder title="Dashboard" stage="P0.9" />;
}

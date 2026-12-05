import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata: Metadata = { title: "Ustawienia" };

export default function SettingsPage() {
  return <ModulePlaceholder title="Ustawienia" stage="P0.5" />;
}

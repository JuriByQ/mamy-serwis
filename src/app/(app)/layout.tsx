import { AppShell } from "@/components/app-shell";
import { requireAdmin } from "@/lib/auth/require-admin";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <AppShell>{children}</AppShell>;
}

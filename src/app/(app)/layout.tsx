import { AppShell } from "@/components/app-shell";
import { requireStaff } from "@/lib/auth/require-staff";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin } = await requireStaff();
  return <AppShell isAdmin={isAdmin}>{children}</AppShell>;
}

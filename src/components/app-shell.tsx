import { SidebarNav } from "@/components/sidebar-nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b p-4 md:w-60 md:shrink-0 md:border-r md:border-b-0 print:hidden">
        <p className="mb-3 px-3 text-lg font-semibold">ServiceDesk</p>
        <SidebarNav />
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}

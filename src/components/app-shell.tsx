import { LogOut } from "lucide-react";
import { GlobalSearch } from "@/components/global-search";
import { SidebarNav } from "@/components/sidebar-nav";
import { Button } from "@/components/ui/button";
import { logout } from "@/modules/auth/actions";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b p-4 md:w-60 md:shrink-0 md:border-r md:border-b-0 print:hidden">
        <SidebarNav>
          <form action={logout} className="mt-4">
            <Button type="submit" variant="outline" className="w-full">
              <LogOut aria-hidden="true" data-icon="inline-start" />
              Wyloguj się
            </Button>
          </form>
        </SidebarNav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="px-4 pt-4 md:px-8 md:pt-6 print:hidden">
          <GlobalSearch />
        </header>
        <main className="p-4 md:p-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}

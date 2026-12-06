import { BrandLogo } from "@/components/brand-logo";
import { GlobalSearch } from "@/components/global-search";
import { SidebarNav } from "@/components/sidebar-nav";
import { Button } from "@/components/ui/button";
import { logout } from "@/modules/auth/actions";

export function AppShell({ children, isAdmin }: { children: React.ReactNode; isAdmin: boolean }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <SidebarNav isAdmin={isAdmin}>
        <form action={logout}>
          <Button type="submit" variant="outline" className="min-h-11 w-full">
            Wyloguj się
          </Button>
        </form>
      </SidebarNav>
      <div className="min-w-0 flex-1">
        <header className="px-4 pt-4 md:px-8 md:pt-5 print:hidden">
          <BrandLogo className="mb-3 md:hidden" />
          <GlobalSearch />
        </header>
        {/* Odstęp na dole mieści stały pasek telefonu. */}
        <main className="p-4 pb-[calc(9rem+env(safe-area-inset-bottom))] md:px-8 md:pt-6 md:pb-12 print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Ellipsis,
  LayoutDashboard,
  SlidersHorizontal,
  UsersRound,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { buttonVariants } from "@/components/ui/button";
import { activeHref, isOrderScreen, NEW_ORDER, visibleNavItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/zlecenia": ClipboardList,
  "/klienci": UsersRound,
  "/ustawienia": SlidersHorizontal,
};

const item =
  "text-muted-foreground flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-lg text-[13px] md:min-h-10 md:flex-row md:justify-start md:gap-2.5 md:px-2.5 md:text-sm pointer-coarse:min-h-11";
const current = "text-primary md:bg-background md:text-foreground font-semibold";
// Na telefonie te pozycje czekają pod „Więcej”.
const SECONDARY: string = "/ustawienia";

/** Od `md` panel z boku, niżej stały pasek na dole (poza ekranem zlecenia). `children` to akcja pod listą. */
export function SidebarNav({ children, isAdmin }: { children: React.ReactNode; isAdmin: boolean }) {
  const pathname = usePathname();
  const active = activeHref(pathname);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;

  return (
    <aside
      className={cn(
        "bg-card fixed inset-x-0 bottom-0 z-40 flex flex-col gap-1 border-t px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:sticky md:top-0 md:h-screen md:w-52 md:shrink-0 md:self-start md:overflow-y-auto md:border-t-0 md:border-r md:px-3.5 md:pt-5 print:hidden",
        isOrderScreen(pathname) && "max-md:hidden",
      )}
    >
      <BrandLogo className="hidden px-1.5 pb-4 md:flex" />
      <Link href={NEW_ORDER.href} className={buttonVariants({ className: "md:mb-3" })}>
        {NEW_ORDER.label}
      </Link>
      <nav aria-label="Menu główne">
        <ul className="grid grid-cols-4 md:flex md:flex-col md:gap-0.5">
          {visibleNavItems(isAdmin).map(({ href, label }) => {
            const Icon = ICONS[href];
            return (
              <li
                key={href}
                className={cn(
                  href === SECONDARY && "max-md:order-last max-md:col-span-4",
                  href === SECONDARY && !open && "max-md:hidden",
                )}
              >
                <Link
                  href={href}
                  aria-current={href === active ? "page" : undefined}
                  onClick={() => setOpenAt(null)}
                  className={cn(item, href === active && current)}
                >
                  {Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
                  {label}
                </Link>
              </li>
            );
          })}
          <li className="md:hidden">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenAt(open ? null : pathname)}
              className={cn(item, (open || active === SECONDARY) && current)}
            >
              <Ellipsis className="size-5 shrink-0" aria-hidden="true" />
              Więcej
            </button>
          </li>
        </ul>
      </nav>
      <div className={cn("md:mt-auto md:block", !open && "hidden")}>{children}</div>
    </aside>
  );
}

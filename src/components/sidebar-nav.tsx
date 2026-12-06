"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  CirclePlus,
  ClipboardList,
  FileText,
  LayoutDashboard,
  ListChecks,
  Menu,
  SlidersHorizontal,
  Timer,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { activeHref, NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/zlecenia/nowe": CirclePlus,
  "/zlecenia": ClipboardList,
  "/zlecenia/nieprzypisane": UserX,
  "/klienci": Users,
  "/kolejki": ListChecks,
  "/diagnostyka": Activity,
  "/dziennik": Timer,
  "/dokumenty": FileText,
  "/ustawienia": SlidersHorizontal,
};

export function SidebarNav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const active = activeHref(pathname);
  // Na telefonie menu jest zwinięte i zamyka się po przejściu na inną stronę.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;

  return (
    <>
      <div className="flex items-center justify-between gap-3 md:mb-3">
        <Logo className="px-3" />
        <Button
          type="button"
          variant="outline"
          className="md:hidden"
          aria-expanded={open}
          onClick={() => setOpenAt(open ? null : pathname)}
        >
          <Menu aria-hidden="true" data-icon="inline-start" />
          Menu
        </Button>
      </div>
      <div className={cn("mt-3 md:mt-0 md:block", !open && "hidden")}>
        <nav aria-label="Menu główne">
          <ul className="grid grid-cols-2 gap-1 md:flex md:flex-col">
            {NAV_ITEMS.map((item) => {
              const Icon = ICONS[item.href];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={item.href === active ? "page" : undefined}
                    className={cn(
                      "hover:bg-muted flex min-h-11 items-center gap-3 rounded-[9px] px-3 text-sm",
                      item.href === active &&
                        "bg-primary/10 text-primary hover:bg-primary/10 font-semibold",
                    )}
                  >
                    {Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {children}
      </div>
    </>
  );
}

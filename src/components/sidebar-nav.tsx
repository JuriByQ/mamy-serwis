"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { activeHref, NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function SidebarNav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const active = activeHref(pathname);
  // Na telefonie menu jest zwinięte i zamyka się po przejściu na inną stronę.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;

  return (
    <>
      <div className="flex items-center justify-between gap-3 md:mb-3">
        <p className="px-3 text-lg font-semibold">ServiceDesk</p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 md:hidden"
          aria-expanded={open}
          onClick={() => setOpenAt(open ? null : pathname)}
        >
          Menu
        </Button>
      </div>
      <div className={cn("mt-3 md:mt-0 md:block", !open && "hidden")}>
        <nav aria-label="Menu główne">
          <ul className="grid grid-cols-2 gap-1 md:flex md:flex-col">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.href === active ? "page" : undefined}
                  className={cn(
                    "hover:bg-muted flex min-h-11 items-center rounded-md px-3 text-sm",
                    item.href === active && "bg-primary text-primary-foreground hover:bg-primary",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {children}
      </div>
    </>
  );
}

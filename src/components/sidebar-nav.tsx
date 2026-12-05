"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeHref, NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function SidebarNav() {
  const active = activeHref(usePathname());

  return (
    <nav aria-label="Menu główne">
      <ul className="flex flex-wrap gap-1 md:flex-col">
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
  );
}

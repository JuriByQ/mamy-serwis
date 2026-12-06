"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { backTarget } from "@/lib/navigation";

const KEY = "servicedesk:lista";

/** Zapamiętuje listę, z której otwiera się zlecenie. */
export function RememberList() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, search ? `${pathname}?${search}` : pathname);
    } catch {
      // Zablokowana pamięć przeglądarki: powrót prowadzi na listę zleceń.
    }
  }, [pathname, search]);
  return null;
}

const never = () => () => {};
const saved = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function BackLink() {
  const { href, label } = backTarget(useSyncExternalStore(never, saved, () => null));
  return (
    <Link href={href} className="underline">
      {label}
    </Link>
  );
}

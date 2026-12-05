export const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/zlecenia/nowe", label: "Nowe zlecenie" },
  { href: "/zlecenia", label: "Wszystkie zlecenia" },
  { href: "/zlecenia/nieprzypisane", label: "Nieprzypisane" },
  { href: "/klienci", label: "Baza klientów" },
  { href: "/kolejki", label: "Kolejki techników" },
  { href: "/diagnostyka", label: "Diagnostyka" },
  { href: "/dziennik", label: "Dziennik pracy" },
  { href: "/dokumenty", label: "Dokumenty" },
  { href: "/ustawienia", label: "Ustawienia" },
] as const;

/** Pozycja menu dla adresu: najdłuższy pasujący prefiks całych segmentów. */
export function activeHref(pathname: string): string | null {
  const matches = NAV_ITEMS.map((item) => item.href).filter((href) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`),
  );
  return matches.sort((a, b) => b.length - a.length)[0] ?? null;
}

export const NAV_ITEMS = [
  { href: "/", label: "Dziś" },
  { href: "/zlecenia", label: "Zlecenia" },
  { href: "/klienci", label: "Klienci" },
  { href: "/ustawienia", label: "Ustawienia" },
] as const;

/** Główna akcja menu; nie jest pozycją listy. */
export const NEW_ORDER = { href: "/zlecenia/nowe", label: "+ Nowe zlecenie" } as const;

const within = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/** Pozycja menu dla adresu: dopasowanie całych segmentów. */
export function activeHref(pathname: string): string | null {
  if (within(pathname, NEW_ORDER.href)) return null;
  // Podgląd dokumentu należy do zleceń; lista dokumentów jest ich trybem.
  if (within(pathname, "/dokumenty")) return "/zlecenia";
  return NAV_ITEMS.find((item) => within(pathname, item.href))?.href ?? null;
}

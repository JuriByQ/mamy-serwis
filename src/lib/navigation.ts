export const NAV_ITEMS = [
  { href: "/", label: "Dziś" },
  { href: "/zlecenia", label: "Zlecenia" },
  { href: "/klienci", label: "Klienci" },
  { href: "/ustawienia", label: "Ustawienia" },
] as const;

/**
 * Pozycje tylko dla admina. Ustawienia widzi każdy pracownik (E3: szablony), ale pracowników,
 * konta i usługi (D33) pokazuje tylko admin: pilnuje tego sama strona.
 */
export const ADMIN_ONLY: readonly string[] = [];

export function visibleNavItems(isAdmin: boolean) {
  return NAV_ITEMS.filter((item) => isAdmin || !ADMIN_ONLY.includes(item.href));
}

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

const ORDER_SCREEN = /^\/zlecenia\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Ekran jednego zlecenia: na telefonie dolny pasek należy do jego działań. */
export const isOrderScreen = (pathname: string) => ORDER_SCREEN.test(pathname);

/** Powrót z ekranu zlecenia. Przyjmuje tylko adresy „Dziś” i listy zleceń. */
export function backTarget(saved: string | null) {
  if (saved === "/") return { href: "/", label: "← Dziś" };
  const list = saved && /^\/zlecenia($|[/?])/.test(saved) ? saved : "/zlecenia";
  return { href: list, label: "← Zlecenia" };
}

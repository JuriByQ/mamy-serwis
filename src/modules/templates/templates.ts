export type Visibility = "internal" | "public";

export type Template = {
  id: string;
  name: string;
  body: string;
  category: string;
  visibility: Visibility;
  is_active: boolean;
};

export const CATEGORIES = [
  { code: "service_actions", label: "Czynności serwisowe" },
  { code: "diagnostics", label: "Diagnostyka" },
  { code: "customer_messages", label: "Komunikaty dla klienta" },
  { code: "internal_notes", label: "Notatki wewnętrzne" },
  { code: "recommendations", label: "Zalecenia" },
] as const;

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  internal: "Wewnętrzny",
  public: "Dla klienta",
};

export const NAME_MAX = 80;
export const BODY_MAX = 1000;

export const categoryLabel = (code: string) =>
  CATEGORIES.find((category) => category.code === code)?.label ?? code;

/** Kategoria wymusza widoczność; reszta kategorii pozwala wybrać. */
export function forcedVisibility(category: string): Visibility | null {
  if (category === "customer_messages") return "public";
  if (category === "internal_notes") return "internal";
  return null;
}

const fold = (text: string) => text.toLocaleLowerCase("pl");

/**
 * Szablony do wybieraka. `publicOnly` (pola, które zobaczy klient) dopuszcza tylko szablony
 * oznaczone jako „dla klienta”: wewnętrzny tekst nie trafi tam bez świadomej zmiany szablonu.
 */
export function pickable(
  templates: Template[],
  options: { query?: string; category?: string; publicOnly?: boolean },
): Template[] {
  const query = fold((options.query ?? "").trim());
  return templates.filter(
    (template) =>
      template.is_active &&
      (!options.publicOnly || template.visibility === "public") &&
      (!options.category || template.category === options.category) &&
      (!query || fold(`${template.name} ${template.body}`).includes(query)),
  );
}

/** Wstawia kopię tekstu na koniec pola; `null`, gdy po wstawieniu przekroczyłby limit. */
export function appendTemplate(
  current: string,
  body: string,
  max: number | null,
  multiline: boolean,
): string | null {
  const trimmed = current.trimEnd();
  const next = trimmed ? `${trimmed}${multiline ? "\n" : " "}${body}` : body;
  return max !== null && next.length > max ? null : next;
}

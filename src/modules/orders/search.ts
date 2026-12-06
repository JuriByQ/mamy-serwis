import { parseSearch } from "@/modules/customers/search";

/** Argumenty `search_orders`: tekst zawsze, cyfry tylko gdy zapytanie wygląda na telefon. */
export function searchArgs(query: string) {
  const text = query.trim().slice(0, 100);
  const parsed = parseSearch(text);
  return { p_text: text, p_digits: parsed.kind === "phone" ? parsed.digits : "" };
}

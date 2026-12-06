export type CustomerSearch =
  { kind: "all" } | { kind: "phone"; digits: string } | { kind: "name"; pattern: string };

export function parseSearch(query: string): CustomerSearch {
  const text = query.trim().slice(0, 100);
  if (/^[\d\s()+.-]*$/.test(text)) {
    const digits = text.replace(/^(\+|00)\s*48/, "").replace(/\D/g, "");
    return digits ? { kind: "phone", digits } : { kind: "all" };
  }
  // `*` PostgREST traktuje jak `%`, więc wypada; `%`, `_` i `\` mają być dosłowne.
  const literal = text.replaceAll("*", "").replace(/[\\%_]/g, "\\$&");
  return { kind: "name", pattern: `%${literal}%` };
}

/** Filtr PostgREST `or`: wzorzec w cudzysłowie, więc przecinki i nawiasy są dosłowne. */
export function nameFilter(pattern: string) {
  const quoted = `"${pattern.replace(/[\\"]/g, "\\$&")}"`;
  return ["last_name", "first_name", "email"]
    .map((column) => `${column}.ilike.${quoted}`)
    .join(",");
}

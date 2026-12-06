/** Wpis audytu klienta: baza trzyma tylko nazwy zmienionych kolumn, nigdy wartości. */
export type AuditEntry = {
  id: number;
  action: string;
  created_at: string;
  details: { columns?: string[] };
};

const FIELDS: Record<string, string> = {
  first_name: "Imię",
  last_name: "Nazwisko",
  phone: "Telefon",
  email: "E-mail",
  notes: "Uwagi",
};

export function customerChanges(entries: readonly AuditEntry[]) {
  return entries.flatMap((entry) => {
    const fields = (entry.details.columns ?? []).flatMap((column) => FIELDS[column] ?? []);
    const text =
      entry.action === "insert"
        ? "Dodano klienta"
        : fields.length > 0 && `Zmieniono: ${fields.join(", ")}`;
    return text ? [{ id: entry.id, at: entry.created_at, text }] : [];
  });
}

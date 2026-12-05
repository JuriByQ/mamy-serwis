import { formatGrosze, PART_CATEGORIES, partsTotalGrosze, SUPPLIERS } from "./parts";

type Part = {
  category: string;
  name: string;
  quantity: number;
  serial_number: string | null;
  supplied_by: string;
  unit_price: number | null;
};

/** Wiersze sekcji „Części”: pozycje ponumerowane, na końcu suma. */
export function describeParts(parts: Part[]): [string, string][] {
  if (parts.length === 0) return [];
  const lines = parts.map((part, index): [string, string] => {
    const category = PART_CATEGORIES.find((item) => item.value === part.category)?.label;
    const supplier = SUPPLIERS.find((item) => item.value === part.supplied_by)?.label;
    const price =
      part.unit_price === null ? "bez ceny" : formatGrosze(Math.round(part.unit_price * 100));
    const serial = part.serial_number ? `, nr ${part.serial_number}` : "";
    const line = `${category}: ${part.name}, ${part.quantity} × ${price}, dostarcza: ${supplier}${serial}`;
    return [`${index + 1}.`, line];
  });
  return [...lines, ["Razem", formatGrosze(partsTotalGrosze(parts))]];
}

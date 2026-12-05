import { z } from "zod";
import { optionalText } from "@/lib/optional-text";

export const PART_CATEGORIES = [
  { value: "cpu", label: "Procesor" },
  { value: "gpu", label: "Karta graficzna" },
  { value: "motherboard", label: "Płyta główna" },
  { value: "ram", label: "RAM" },
  { value: "psu", label: "Zasilacz" },
  { value: "disk", label: "Dysk" },
  { value: "case", label: "Obudowa" },
  { value: "cooling", label: "Chłodzenie" },
  { value: "other", label: "Inne" },
] as const;

export const SUPPLIERS = [
  { value: "shop", label: "my" },
  { value: "client", label: "klient" },
] as const;

/** Cena w złotych z polskim zapisem. `null` to brak ceny, `undefined` to błąd. */
export function parsePrice(input: string): number | null | undefined {
  const text = input.replace(/\s/g, "").replace(",", ".");
  if (!text) return null;
  return /^\d{1,7}(\.\d{1,2})?$/.test(text) ? Number(text) : undefined;
}

export const partSchema = z.object({
  category: z.enum(
    PART_CATEGORIES.map((item) => item.value),
    { error: "Wybierz rodzaj części." },
  ),
  name: z.string().trim().min(1, "Podaj nazwę każdej części.").max(200, "Maksymalnie 200 znaków."),
  quantity: z
    .string()
    .trim()
    .regex(/^[1-9]\d{0,2}$/, "Ilość to liczba od 1 do 999.")
    .transform(Number),
  serial_number: optionalText(200),
  supplied_by: z.enum(["shop", "client"], { error: "Wybierz, kto dostarcza część." }),
  unit_price: z.string().transform((value, context) => {
    const price = parsePrice(value);
    if (price === undefined) {
      context.addIssue({ code: "custom", message: "Cena to kwota w złotych, np. 249,99." });
      return z.NEVER;
    }
    return price;
  }),
});

/** Suma w groszach; części bez ceny liczą się jako zero. */
export const partsTotalGrosze = (parts: { quantity: number; unit_price: number | null }[]) =>
  parts.reduce((sum, part) => sum + Math.round((part.unit_price ?? 0) * 100) * part.quantity, 0);

const money = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" });
export const formatGrosze = (grosze: number) => money.format(grosze / 100);

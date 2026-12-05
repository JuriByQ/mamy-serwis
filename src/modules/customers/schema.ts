import { z } from "zod";
import { normalizePhone } from "./phone";

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksymalnie ${max} znaków.`)
    .transform((value) => value || null);

export const customerSchema = z
  .object({
    first_name: optional(100),
    last_name: z.string().trim().min(1, "Podaj nazwisko.").max(100, "Maksymalnie 100 znaków."),
    phone: z
      .string()
      .trim()
      .max(30, "Podaj poprawny numer telefonu.")
      .refine((value) => normalizePhone(value) !== null, "Podaj poprawny numer telefonu."),
    email: optional(200).refine(
      (value) => value === null || z.email().safeParse(value).success,
      "Podaj poprawny adres e-mail.",
    ),
    notes: optional(2000),
  })
  .transform((customer) => ({ ...customer, phone_normalized: normalizePhone(customer.phone)! }));

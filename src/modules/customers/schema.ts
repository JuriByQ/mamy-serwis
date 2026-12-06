import { z } from "zod";
import { optionalText as optional } from "@/lib/optional-text";
import { normalizePhone } from "./phone";

/** D20: wystarczy jedna z danych: imię, nazwisko, telefon albo e-mail. */
export const customerSchema = z
  .object({
    first_name: optional(100),
    last_name: optional(100),
    phone: optional(30).refine(
      (value) => value === null || normalizePhone(value) !== null,
      "Podaj poprawny numer telefonu.",
    ),
    email: optional(200).refine(
      (value) => value === null || z.email().safeParse(value).success,
      "Podaj poprawny adres e-mail.",
    ),
    notes: optional(2000),
  })
  .refine(
    (customer) => customer.first_name || customer.last_name || customer.phone || customer.email,
    "Podaj co najmniej jedno: imię, nazwisko, telefon lub e-mail.",
  )
  .transform((customer) => ({
    ...customer,
    phone_normalized: customer.phone ? normalizePhone(customer.phone) : null,
  }));

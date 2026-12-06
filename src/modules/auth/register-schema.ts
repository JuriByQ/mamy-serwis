import { z } from "zod";

/** Rejestracja: sam adres i hasło. Rolę nadaje później administrator. */
export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email("Podaj poprawny adres e-mail.")),
    password: z
      .string()
      .min(12, "Hasło ma mieć co najmniej 12 znaków.")
      .max(200, "Hasło ma najwyżej 200 znaków."),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Hasła nie są takie same.",
    path: ["confirm"],
  })
  .transform(({ email, password }) => ({ email, password }));

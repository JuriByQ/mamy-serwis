import { z } from "zod";

export const detailsSchema = z.object({
  received_by: z.guid({ error: "Wybierz osobę przyjmującą." }),
  technician: z
    .union([z.literal(""), z.guid()], { error: "Wybierz technika z listy." })
    .default("")
    .transform((value) => value || null),
  fault_description: z
    .string()
    .trim()
    .min(1, "Opisz zgłoszoną usterkę.")
    .max(2000, "Maksymalnie 2000 znaków."),
  priority: z.enum(["normal", "high", "urgent"], { error: "Wybierz priorytet." }).default("normal"),
  due_date: z
    .string()
    .default("")
    .refine(
      (value) => value === "" || z.iso.date().safeParse(value).success,
      "Podaj poprawny termin.",
    )
    .transform((value) => value || null),
});

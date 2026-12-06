import { z } from "zod";
import { ACTIVITIES, type Activity } from "./activities";

const MINUTES = "Czas to liczba minut od 1 do 100000.";

/** D23: czas opcjonalny, reszta obowiązkowa. */
export const workLogSchema = z.object({
  employee_id: z.guid("Wybierz pracownika."),
  activity: z.enum(
    Object.keys(ACTIVITIES) as [Activity, ...Activity[]],
    "Wybierz rodzaj czynności.",
  ),
  description: z.string().trim().min(1, "Wpisz notatkę.").max(4000, "Maksymalnie 4000 znaków."),
  minutes: z
    .string()
    .trim()
    .regex(/^\d*$/, MINUTES)
    .transform((value) => (value === "" ? undefined : Number(value)))
    .pipe(z.number().min(1, MINUTES).max(100000, MINUTES).optional())
    .optional(),
  corrects_id: z.guid().optional(),
  /** D31: czas wpisany ręcznie albo zmieniony wymaga uzasadnienia; baza pilnuje, kiedy. */
  time_reason: z
    .string()
    .trim()
    .max(500, "Uzasadnienie: do 500 znaków.")
    .transform((value) => value || undefined)
    .optional(),
});

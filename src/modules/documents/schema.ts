import { z } from "zod";
import { optionalText } from "@/lib/optional-text";
import { printSchema } from "./print";

export const QUALITY_ITEMS = [
  ["fault_verified", "Usterka sprawdzona"],
  ["device_tested", "Urządzenie przetestowane"],
  ["accessories_complete", "Akcesoria kompletne"],
  ["data_policy_respected", "Polityka danych dotrzymana"],
] as const;

const checked = z.boolean().default(false);

/** D6. */
export const qualitySchema = z.object({
  employee_id: z.guid("Wybierz, kto sprawdził."),
  fault_verified: checked,
  device_tested: checked,
  accessories_complete: checked,
  data_policy_respected: checked,
  notes: optionalText(1000),
});

/** D7. */
export const releaseSchema = z.object({
  employee_id: z.guid("Wybierz, kto wydał."),
  recipient_name: z
    .string()
    .trim()
    .min(1, "Podaj, kto odebrał sprzęt.")
    .max(200, "Maksymalnie 200 znaków."),
  returned_accessories: z.array(z.string()).max(20).default([]),
  returned_other: checked,
  notes: optionalText(1000),
  /** D37: powód zwrotu widoczny dla klienta, osobny od notatki statusu. */
  customer_reason: optionalText(300),
  print: printSchema.default({ steps: [], notes: [], messages: [] }),
});

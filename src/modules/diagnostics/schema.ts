import { z } from "zod";
import { RESULTS, type DiagnosticResult } from "./results";

const text = z.string().trim().max(4000, "Maksymalnie 4000 znaków.").default("");

/** D21: obowiązkowe tylko technik i wynik. */
export const diagnosticSchema = z.object({
  employee_id: z.guid("Wybierz technika."),
  result: z.enum(
    Object.keys(RESULTS) as [DiagnosticResult, ...DiagnosticResult[]],
    "Wybierz wynik diagnostyki.",
  ),
  symptoms: text,
  tests_performed: text,
  findings: text,
  recommendations: text,
  corrects_id: z.guid().optional(),
});

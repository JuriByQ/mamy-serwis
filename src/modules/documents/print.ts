import { z } from "zod";

/** D24: co z dziennika i diagnozy trafia na wydruk wydania. Baza sprawdza identyfikatory. */
export const printSchema = z.object({
  steps: z.array(z.object({ id: z.guid(), note: z.boolean(), time: z.boolean() })).max(500),
  diagnostic: z
    .object({ id: z.guid(), findings: z.boolean(), recommendations: z.boolean() })
    .optional(),
});
export type PrintChoice = z.infer<typeof printSchema>;

/** Notatka i czas liczą się tylko przy zaznaczonym kroku. */
export function readPrint(data: FormData): PrintChoice {
  const values = (name: string) => data.getAll(name).map(String);
  const notes = new Set(values("print_note"));
  const times = new Set(values("print_time"));
  const choice: PrintChoice = {
    steps: values("print_step").map((id) => ({ id, note: notes.has(id), time: times.has(id) })),
  };
  const id = String(data.get("print_diagnostic") ?? "");
  const findings = data.get("print_findings") === "on";
  const recommendations = data.get("print_recommendations") === "on";
  if (id && (findings || recommendations)) choice.diagnostic = { id, findings, recommendations };
  return choice;
}

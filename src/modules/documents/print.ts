import { z } from "zod";
import { ACTIVITIES, type Activity } from "@/modules/work-logs/activities";

const activity = z.enum(Object.keys(ACTIVITIES) as [Activity, ...Activity[]]);

/** D24: co z dziennika i diagnozy trafia na wydruk wydania. Baza sprawdza identyfikatory. */
export const printSchema = z.object({
  steps: z.array(z.object({ id: z.guid(), note: z.boolean(), time: z.boolean() })).max(500),
  diagnostic: z
    .object({ id: z.guid(), findings: z.boolean(), recommendations: z.boolean() })
    .optional(),
  /** U4: zaznaczona notatka czynności to jej pełny zbiór punktów; baza sprawdza, że jest aktualny. */
  notes: z
    .array(z.object({ activity, points: z.array(z.guid()).min(1).max(500) }))
    .max(8)
    .default([]),
  /** E2b: opublikowane komunikaty dla klienta wybrane na wydruk. */
  messages: z.array(z.guid()).max(50).default([]),
});
export type PrintChoice = z.infer<typeof printSchema>;

/** Notatka i czas liczą się tylko przy zaznaczonym kroku. */
export function readPrint(data: FormData): PrintChoice {
  const values = (name: string) => data.getAll(name).map(String);
  const notes = new Set(values("print_note"));
  const times = new Set(values("print_time"));
  const choice: PrintChoice = {
    steps: values("print_step").map((id) => ({ id, note: notes.has(id), time: times.has(id) })),
    notes: [],
    messages: values("print_messages"),
  };
  const id = String(data.get("print_diagnostic") ?? "");
  const findings = data.get("print_findings") === "on";
  const recommendations = data.get("print_recommendations") === "on";
  if (id && (findings || recommendations)) choice.diagnostic = { id, findings, recommendations };
  // Punkty liczą się tylko przy zaznaczonej notatce czynności.
  for (const name of new Set(values("print_notes"))) {
    choice.notes.push({ activity: name as Activity, points: values(`print_points:${name}`) });
  }
  return choice;
}

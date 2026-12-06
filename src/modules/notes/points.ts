import type { Activity } from "@/modules/work-logs/activities";

export type NotePoint = {
  id: string;
  activity: Activity;
  body: string;
  created_at: string;
  withdrawn_at: string | null;
};

export const NOTE_MAX = 300;

/** Niewycofane punkty czynności, od najstarszego. */
export function activePoints(points: readonly NotePoint[], activity: Activity): NotePoint[] {
  return points
    .filter((point) => point.activity === activity && point.withdrawn_at === null)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

/** Punkty jako tekst do pola „Notatka” przy zakończeniu kroku: każdy w wierszu „• …”. */
export function noteDraft(points: readonly NotePoint[], activity: Activity): string {
  return activePoints(points, activity)
    .map((point) => `• ${point.body}`)
    .join("\n");
}

/** Ten sam zbiór identyfikatorów, bez względu na kolejność. */
export function sameNote(previous: readonly string[], current: readonly string[]): boolean {
  if (previous.length === 0 || previous.length !== current.length) return false;
  const known = new Set(previous);
  return known.size === previous.length && current.every((id) => known.has(id));
}

import { currentLogs, type Activity, type WorkLog } from "./activities";

/** Sesja pracy (D30): jeden technik, jedna czynność, odcinki od „Start”/„Wznów” do „Pauza”. */
export type SessionRow = {
  id: string;
  activity: Activity;
  elapsed_seconds: number;
  running_since: string | null;
  closed_at: string | null;
  work_log_id: string | null;
  employees: { name: string };
  work_timer_segments: {
    id: number;
    started_at: string;
    ended_at: string | null;
    source: "timer" | "historical";
  }[];
};

export type TechnicianTime = { name: string; seconds: number; sessions: number };

/**
 * Czas każdego technika: wpisy dziennika (poprawiony liczony raz) i trwające pomiary.
 * Sesje liczymy bez odrzuconych (zamkniętych bez wpisu). Czas nie jest liczony dwa razy:
 * zakończona sesja jest w dzienniku, otwarta w pomiarze.
 */
export function technicianTimes(
  sessions: SessionRow[],
  logs: WorkLog[],
  now = Date.now(),
): TechnicianTime[] {
  const byName = new Map<string, TechnicianTime>();
  const entry = (name: string) => {
    const found = byName.get(name) ?? { name, seconds: 0, sessions: 0 };
    byName.set(name, found);
    return found;
  };
  for (const log of currentLogs(logs)) {
    entry(log.employees.name).seconds += (log.minutes ?? 0) * 60;
  }
  for (const session of sessions) {
    const discarded = session.closed_at !== null && session.work_log_id === null;
    if (discarded) continue;
    const row = entry(session.employees.name);
    row.sessions += 1;
    if (session.closed_at === null) {
      const running = session.running_since
        ? Math.max(0, Math.floor((now - Date.parse(session.running_since)) / 1000))
        : 0;
      row.seconds += session.elapsed_seconds + running;
    }
  }
  return [...byName.values()].sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name));
}

export type SegmentRow = {
  key: string;
  name: string;
  activity: Activity;
  startedAt: string;
  endedAt: string | null;
  historical: boolean;
};

/** Historia odcinków od najstarszego. */
export function segmentRows(sessions: SessionRow[]): SegmentRow[] {
  return sessions
    .flatMap((session) =>
      session.work_timer_segments.map((segment) => ({
        key: `${session.id}-${segment.id}`,
        name: session.employees.name,
        activity: session.activity,
        startedAt: segment.started_at,
        endedAt: segment.ended_at,
        historical: segment.source === "historical",
      })),
    )
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
}

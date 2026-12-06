import { describe, expect, it } from "vitest";
import type { WorkLog } from "@/modules/work-logs/activities";
import { segmentRows, technicianTimes, type SessionRow } from "@/modules/work-logs/sessions";

const NOW = Date.parse("2026-12-06T12:00:00Z");

const session = (patch: Partial<SessionRow> & { name: string }): SessionRow => ({
  id: patch.id ?? patch.name,
  activity: "repair",
  elapsed_seconds: 0,
  running_since: null,
  closed_at: null,
  work_log_id: null,
  employees: { name: patch.name },
  work_timer_segments: [],
  ...patch,
});

const log = (id: string, name: string, minutes: number | null, corrects: string | null = null) =>
  ({
    id,
    activity: "repair",
    description: "x",
    minutes,
    corrects_id: corrects,
    created_at: `2026-12-06T10:0${id.length}:00Z`,
    employees: { name },
  }) satisfies WorkLog;

describe("czas techników", () => {
  it("dwóch techników po 30 minut to 60 minut nakładu", () => {
    const people = technicianTimes([], [log("a", "Ola", 30), log("bb", "Jan", 30)], NOW);
    expect(people.reduce((sum, person) => sum + person.seconds, 0)).toBe(3600);
  });

  it("poprawiony wpis liczy się raz", () => {
    const people = technicianTimes([], [log("a", "Ola", 30), log("bb", "Ola", 45, "a")], NOW);
    expect(people).toEqual([{ name: "Ola", seconds: 2700, sessions: 0 }]);
  });

  it("trwający pomiar dolicza czas do teraz, zamknięty jest już w dzienniku", () => {
    const people = technicianTimes(
      [
        session({
          name: "Jan",
          elapsed_seconds: 100,
          running_since: new Date(NOW - 60_000).toISOString(),
        }),
        session({ name: "Ola", id: "s2", elapsed_seconds: 600, closed_at: "x", work_log_id: "a" }),
      ],
      [log("a", "Ola", 10)],
      NOW,
    );
    expect(people).toEqual([
      { name: "Ola", seconds: 600, sessions: 1 },
      { name: "Jan", seconds: 160, sessions: 1 },
    ]);
  });

  it("odrzucona sesja nie jest sesją ani czasem", () => {
    const people = technicianTimes(
      [session({ name: "Jan", elapsed_seconds: 900, closed_at: "x", work_log_id: null })],
      [],
      NOW,
    );
    expect(people).toEqual([]);
  });

  it("wpis bez czasu nie dodaje sekund", () => {
    expect(technicianTimes([], [log("a", "Ola", null)], NOW)).toEqual([
      { name: "Ola", seconds: 0, sessions: 0 },
    ]);
  });
});

describe("historia odcinków", () => {
  it("łączy sesje i porządkuje od najstarszego", () => {
    const rows = segmentRows([
      session({
        name: "Jan",
        id: "s1",
        work_timer_segments: [
          { id: 2, started_at: "2026-12-06T11:00:00Z", ended_at: null, source: "timer" },
        ],
      }),
      session({
        name: "Ola",
        id: "s2",
        work_timer_segments: [
          {
            id: 1,
            started_at: "2026-12-06T09:00:00Z",
            ended_at: "2026-12-06T09:30:00Z",
            source: "historical",
          },
        ],
      }),
    ]);
    expect(rows.map((row) => [row.name, row.historical, row.endedAt === null])).toEqual([
      ["Ola", true, false],
      ["Jan", false, true],
    ]);
  });
});

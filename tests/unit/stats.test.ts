import { describe, expect, it } from "vitest";
import {
  breachText,
  byPriority,
  periodRange,
  readPeriod,
  totals,
  type OrderStats,
} from "@/modules/stats/stats";

const row = (patch: Partial<OrderStats>): OrderStats => ({
  priority: "normal",
  received: 0,
  sla_finished: 0,
  sla_running: 0,
  avg_sla_seconds: null,
  with_limit: 0,
  breached: 0,
  avg_work_seconds: null,
  avg_calendar_seconds: null,
  ...patch,
});

describe("E8: statystyki", () => {
  it("nieznany okres wraca do 30 dni", () => {
    expect(readPeriod("90")).toBe("90");
    expect(readPeriod("abc")).toBe("30");
    expect(readPeriod(undefined)).toBe("30");
    expect(readPeriod(["7"])).toBe("30");
  });

  it("okres to ostatnie dni do teraz", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    const { from, to } = periodRange("7", now);
    expect(from).toBe("2026-11-29T12:00:00.000Z");
    expect(Date.parse(to)).toBeGreaterThan(now);
  });

  it("priorytety w stałej kolejności", () => {
    const sorted = byPriority([row({ priority: "urgent" }), row({ priority: "normal" })]);
    expect(sorted.map((item) => item.priority)).toEqual(["normal", "urgent"]);
  });

  it("przekroczenia tylko przy ustalonym limicie", () => {
    expect(breachText(row({ with_limit: 0, breached: 0 }))).toBe("brak limitu");
    expect(breachText(row({ with_limit: 4, breached: 1 }))).toBe("1 z 4");
  });

  it("sumy liczą wszystkie priorytety", () => {
    expect(
      totals([
        row({ received: 3, sla_finished: 2, with_limit: 3, breached: 1 }),
        row({ priority: "urgent", received: 1, sla_finished: 1 }),
      ]),
    ).toEqual({ received: 4, finished: 3, breached: 1, withLimit: 3 });
  });
});

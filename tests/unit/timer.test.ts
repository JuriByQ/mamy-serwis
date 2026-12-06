import { describe, expect, it } from "vitest";
import {
  defaultActivity,
  formatClock,
  measuredMinutes,
  stopwatchRows,
  type Timer,
} from "@/modules/work-logs/timer";

describe("stoper", () => {
  it("pokazuje godziny, minuty i sekundy", () => {
    expect(formatClock(0)).toBe("00:00:00");
    expect(formatClock(2537)).toBe("00:42:17");
    expect(formatClock(100 * 3600 + 61)).toBe("100:01:01");
  });

  it("proponuje minuty tak jak baza: zaokrąglone, najmniej 1", () => {
    expect(measuredMinutes(0)).toBe(1);
    expect(measuredMinutes(89)).toBe(1);
    expect(measuredMinutes(90)).toBe(2);
    expect(measuredMinutes(186)).toBe(3);
  });
});

const open = (activity: Timer["activity"], running = false): Timer => ({
  id: activity,
  activity,
  employee_id: "e",
  seconds: 1,
  running,
});

describe("wybrana czynność stopera", () => {
  it("trwający pomiar wygrywa, potem pierwszy otwarty", () => {
    expect(defaultActivity("in_progress", [open("testing"), open("diagnostics", true)])).toBe(
      "diagnostics",
    );
    expect(defaultActivity("received", [open("testing"), open("diagnostics")])).toBe("testing");
  });

  it.each([
    ["waiting_diagnostics", "diagnostics"],
    ["diagnostics", "diagnostics"],
    ["quality_check", "testing"],
    ["received", "repair"],
    ["in_progress", "repair"],
  ] as const)("bez pomiaru przy %s: %s", (status, activity) => {
    expect(defaultActivity(status, [])).toBe(activity);
  });

  it("pokazuje wybraną czynność i wszystkie inne otwarte pomiary, bez powtórzeń", () => {
    const timers = [open("diagnostics"), open("testing", true)];
    const keys = (selected: Timer["activity"], chosen: string) =>
      stopwatchRows(timers, selected, chosen).map((row) => row.key);
    expect(keys("repair", "e")).toEqual(["repair-e", "diagnostics-e", "testing-e"]);
    expect(keys("testing", "e")).toEqual(["testing-e", "diagnostics-e"]);
    expect(stopwatchRows([], "repair", "e").map((row) => row.key)).toEqual(["repair-e"]);
  });

  it("pomiary różnych techników tej samej czynności to osobne wiersze (D30)", () => {
    const other: Timer = { ...open("repair", true), id: "t2", employee_id: "z" };
    const rows = stopwatchRows([open("repair"), other], "repair", "e");
    expect(rows.map((row) => [row.key, row.timer?.id])).toEqual([
      ["repair-e", "repair"],
      ["repair-z", "t2"],
    ]);
  });

  it("wybrany technik bez pomiaru dostaje pusty wiersz startu", () => {
    const [first] = stopwatchRows([open("repair", true)], "repair", "z");
    expect(first).toMatchObject({ key: "repair-z", employeeId: "z", timer: undefined });
  });
});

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

  it("pokazuje wybraną i wszystkie inne otwarte, bez powtórzeń", () => {
    const timers = [open("diagnostics"), open("testing", true)];
    expect(stopwatchRows(timers, "repair")).toEqual(["repair", "diagnostics", "testing"]);
    expect(stopwatchRows(timers, "testing")).toEqual(["testing", "diagnostics"]);
    expect(stopwatchRows([], "repair")).toEqual(["repair"]);
  });
});

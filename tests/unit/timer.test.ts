import { describe, expect, it } from "vitest";
import { formatClock, measuredMinutes } from "@/modules/work-logs/timer";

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

import { describe, expect, it } from "vitest";
import { legacyTab } from "@/modules/orders/legacy-tab";

describe("legacyTab", () => {
  it.each([
    ["diagnostyka", "?filtr=diagnozy"],
    ["dziennik", "?filtr=prace"],
    ["historia", ""],
    ["urzadzenie", "#urzadzenie"],
    ["dokumenty", "#dokumenty"],
  ])("dawna zakładka %s prowadzi do „%s”", (tab, suffix) => {
    expect(legacyTab(tab)).toBe(suffix);
  });

  it("nie przekierowuje nieznanych wartości", () => {
    for (const value of ["x", "toString", "", undefined, ["dziennik"]]) {
      expect(legacyTab(value)).toBeUndefined();
    }
  });
});

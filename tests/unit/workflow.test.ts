import { describe, expect, it } from "vitest";
import { searchArgs } from "@/modules/orders/search";
import { HINTS, NEXT, needsReason, offered } from "@/modules/orders/status";

describe("przejścia statusów w aplikacji", () => {
  it("dwadzieścia dostępnych teraz przejść", () => {
    const pairs = Object.keys(NEXT).flatMap((from) => offered(from as keyof typeof NEXT));
    expect(pairs).toHaveLength(20);
  });

  it("końcowe statusy nie mają przejść", () => {
    for (const status of ["completed", "cancelled", "uneconomical"] as const) {
      expect(NEXT[status]).toEqual([]);
    }
  });

  it("gotowość i wydanie ustawiają tylko osobne formularze", () => {
    expect(offered("quality_check")).toEqual(["in_progress", "cancelled"]);
    expect(offered("ready_for_pickup")).toEqual([]);
    expect(HINTS.quality_check).toContain("formularz");
  });

  it("D2: notatka przy oczekiwaniu na klienta i anulowaniu", () => {
    expect(needsReason("waiting_customer")).toBe(true);
    expect(needsReason("cancelled")).toBe(true);
    expect(needsReason("in_progress")).toBe(false);
  });
});

describe("wyszukiwarka zleceń", () => {
  it("tekst z literami nie szuka po telefonie", () => {
    expect(searchArgs(" ThinkPad ")).toEqual({ p_text: "ThinkPad", p_digits: "" });
  });

  it("numer w dowolnym zapisie szuka też po telefonie", () => {
    expect(searchArgs("+48 600-100-200")).toEqual({
      p_text: "+48 600-100-200",
      p_digits: "600100200",
    });
  });
});

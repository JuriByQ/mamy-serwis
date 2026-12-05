import { describe, expect, it } from "vitest";
import { describeReport, RESULTS } from "@/modules/diagnostics/results";
import { diagnosticSchema } from "@/modules/diagnostics/schema";
import { HINTS, offered } from "@/modules/orders/status";

const guid = "00000000-0000-4000-8000-000000000001";

describe("raport diagnostyczny", () => {
  it("D21: wystarczą technik i wynik", () => {
    expect(diagnosticSchema.parse({ employee_id: guid, result: "repairable" })).toEqual({
      employee_id: guid,
      result: "repairable",
      symptoms: "",
      tests_performed: "",
      findings: "",
      recommendations: "",
    });
  });

  it("bez technika i wyniku dwa komunikaty", () => {
    const result = diagnosticSchema.safeParse({ employee_id: "", result: "" });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "Wybierz technika.",
      "Wybierz wynik diagnostyki.",
    ]);
  });

  it("przycina tekst i pilnuje długości", () => {
    const base = { employee_id: guid, result: "repairable" };
    expect(diagnosticSchema.parse({ ...base, findings: "  lut " }).findings).toBe("lut");
    expect(diagnosticSchema.safeParse({ ...base, symptoms: "x".repeat(4001) }).success).toBe(false);
  });

  it("pięć wyników ze specyfikacji", () => {
    expect(Object.keys(RESULTS)).toHaveLength(5);
  });

  it("puste pola opisowe nie dają wierszy", () => {
    expect(
      describeReport({ symptoms: "", tests_performed: "", findings: "lut", recommendations: "" }),
    ).toEqual([["Ustalenia", "lut"]]);
  });

  it("kontrola jakości z diagnostyki tylko po wyniku bez usterki", () => {
    expect(offered("diagnostics")).not.toContain("quality_check");
    expect(offered("diagnostics", true)).toContain("quality_check");
    expect(HINTS.diagnostics).toContain("Nie stwierdzono usterki");
  });
});

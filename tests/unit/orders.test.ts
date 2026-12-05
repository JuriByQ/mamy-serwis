import { describe, expect, it } from "vitest";
import { detailsSchema } from "@/modules/orders/schema";
import { isOverdue, todayInWarsaw } from "@/modules/orders/status";

const valid = {
  received_by: "00000000-0000-4000-8000-000000000001",
  technician: "",
  fault_description: " nie włącza się ",
  priority: "normal",
  due_date: "",
};

describe("dane przyjęcia", () => {
  it("D5, D13: technik i termin są opcjonalne", () => {
    expect(detailsSchema.parse(valid)).toEqual({
      ...valid,
      technician: null,
      fault_description: "nie włącza się",
      due_date: null,
    });
  });

  it.each([
    ["received_by", "", "Wybierz osobę przyjmującą."],
    ["fault_description", "  ", "Opisz zgłoszoną usterkę."],
    ["due_date", "2026-02-30", "Podaj poprawny termin."],
    ["priority", "natychmiast", "Wybierz priorytet."],
  ])("odrzuca %s = „%s”", (field, value, message) => {
    const result = detailsSchema.safeParse({ ...valid, [field]: value });
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

describe("D13: przeterminowanie", () => {
  it("po terminie i w toku", () => {
    expect(isOverdue("2026-12-04", "in_progress", "2026-12-05")).toBe(true);
  });

  it.each([
    ["2026-12-05", "received"],
    [null, "received"],
    ["2026-12-01", "ready_for_pickup"],
    ["2026-12-01", "completed"],
    ["2026-12-01", "cancelled"],
    ["2026-12-01", "uneconomical"],
  ] as const)("nie: termin %s, status %s", (due, status) => {
    expect(isOverdue(due, status, "2026-12-05")).toBe(false);
  });

  it("dzień liczy się według Warszawy", () => {
    expect(todayInWarsaw(new Date("2026-12-04T23:30:00Z"))).toBe("2026-12-05");
  });
});

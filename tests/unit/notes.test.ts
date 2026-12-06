import { describe, expect, it } from "vitest";
import { activePoints, noteDraft, sameNote, type NotePoint } from "@/modules/notes/points";

const point = (id: string, activity: NotePoint["activity"], at: string, withdrawn = false) => ({
  id,
  activity,
  body: `treść ${id}`,
  created_at: at,
  withdrawn_at: withdrawn ? "2026-12-06T12:00:00Z" : null,
});

const points = [
  point("b", "repair", "2026-12-06T10:02:00Z"),
  point("a", "repair", "2026-12-06T10:01:00Z"),
  point("w", "repair", "2026-12-06T10:03:00Z", true),
  point("x", "testing", "2026-12-06T10:00:00Z"),
];

describe("punkty notatek", () => {
  it("activePoints pomija wycofane i inne czynności, od najstarszego", () => {
    expect(activePoints(points, "repair").map((p) => p.id)).toEqual(["a", "b"]);
    expect(activePoints(points, "diagnostics")).toEqual([]);
  });

  it("noteDraft: każdy punkt w wierszu, bez punktów pusty tekst", () => {
    expect(noteDraft(points, "repair")).toBe("• treść a\n• treść b");
    expect(noteDraft(points, "other")).toBe("");
  });

  it("sameNote: ten sam zbiór w innej kolejności to prawda", () => {
    expect(sameNote(["a", "b"], ["b", "a"])).toBe(true);
  });

  it.each([
    ["jeden więcej", ["a"], ["a", "b"]],
    ["jeden mniej", ["a", "b"], ["a"]],
    ["inny punkt", ["a", "b"], ["a", "c"]],
    ["brak poprzedniego wyboru", [], ["a"]],
  ])("sameNote: %s to fałsz", (_name, previous, current) => {
    expect(sameNote(previous, current)).toBe(false);
  });
});

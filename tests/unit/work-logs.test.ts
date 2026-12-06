import { describe, expect, it } from "vitest";
import { describeDocument, type Snapshot } from "@/modules/documents/describe";
import { readPrint } from "@/modules/documents/print";
import { ACTIVITIES, currentLogs, formatMinutes } from "@/modules/work-logs/activities";
import { workLogSchema } from "@/modules/work-logs/schema";

const guid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const base = { employee_id: guid(1), activity: "repair", description: " pasta " };

describe("wpis dziennika", () => {
  it("D23: czas opcjonalny, notatka przycięta", () => {
    expect(workLogSchema.parse({ ...base, minutes: "" })).toEqual({
      employee_id: guid(1),
      activity: "repair",
      description: "pasta",
    });
    expect(workLogSchema.parse({ ...base, minutes: " 45 " }).minutes).toBe(45);
  });

  it("odrzuca zły czas i braki", () => {
    for (const minutes of ["0", "-5", "1,5", "abc", "100001"]) {
      expect(workLogSchema.safeParse({ ...base, minutes }).success, minutes).toBe(false);
    }
    const empty = workLogSchema.safeParse({ employee_id: "", activity: "", description: " " });
    expect(empty.error?.issues.map((issue) => issue.message)).toEqual([
      "Wybierz pracownika.",
      "Wybierz rodzaj czynności.",
      "Wpisz notatkę.",
    ]);
  });

  it("osiem rodzajów czynności ze specyfikacji", () => {
    expect(Object.keys(ACTIVITIES)).toHaveLength(8);
  });

  it("aktualne wpisy w kolejności pierwotnych prac", () => {
    const log = (id: string, created_at: string, corrects_id: string | null = null) => ({
      id,
      created_at,
      corrects_id,
    });
    const logs = [
      log("c", "2026-12-05T12:00:00Z", "a"),
      log("b", "2026-12-05T11:00:00Z"),
      log("a", "2026-12-05T10:00:00Z"),
    ];
    expect(currentLogs(logs).map((item) => item.id)).toEqual(["c", "b"]);
  });

  it("czas w godzinach i minutach", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(120)).toBe("2 godz.");
    expect(formatMinutes(135)).toBe("2 godz. 15 min");
  });
});

describe("wybór treści wydruku", () => {
  const form = (entries: [string, string][]) => {
    const data = new FormData();
    for (const [name, value] of entries) data.append(name, value);
    return data;
  };

  it("notatka i czas liczą się tylko przy zaznaczonym kroku", () => {
    expect(
      readPrint(
        form([
          ["print_step", guid(1)],
          ["print_note", guid(1)],
          ["print_time", guid(2)],
        ]),
      ),
    ).toEqual({ steps: [{ id: guid(1), note: true, time: false }], notes: [], messages: [] });
  });

  it("diagnoza tylko gdy coś zaznaczono", () => {
    expect(readPrint(form([["print_diagnostic", guid(3)]]))).toEqual({
      steps: [],
      notes: [],
      messages: [],
    });
    expect(
      readPrint(
        form([
          ["print_diagnostic", guid(3)],
          ["print_findings", "on"],
        ]),
      ),
    ).toEqual({
      steps: [],
      notes: [],
      messages: [],
      diagnostic: { id: guid(3), findings: true, recommendations: false },
    });
  });

  it("notatki: zaznaczona czynność niesie wszystkie swoje punkty, bez zaznaczenia nic", () => {
    expect(
      readPrint(
        form([
          ["print_notes", "repair"],
          ["print_points:repair", guid(1)],
          ["print_points:repair", guid(2)],
          ["print_notes", "testing"],
          ["print_points:testing", guid(3)],
          ["print_points:other", guid(4)],
        ]),
      ).notes,
    ).toEqual([
      { activity: "repair", points: [guid(1), guid(2)] },
      { activity: "testing", points: [guid(3)] },
    ]);
    expect(readPrint(form([["print_points:repair", guid(1)]])).notes).toEqual([]);
    expect(
      readPrint(
        form([
          ["print_messages", guid(5)],
          ["print_messages", guid(6)],
        ]),
      ).messages,
    ).toEqual([guid(5), guid(6)]);
  });
});

describe("wydruk wydania", () => {
  const snapshot = {
    order_number: "x",
    received_at: "2026-12-05T10:00:00Z",
    issued_at: "2026-12-05T10:00:00Z",
    status: "completed",
    fault_description: "x",
    received_by: "Wiktor",
    customer: { first_name: "Ola", last_name: null, phone: null, email: null },
    device: { type: "gpu", data_policy: "not_applicable", accessories: [], damage: [] },
    services: [{ name: "Naprawa", description: "opis" }],
    parts: [],
    release: {
      released_at: "2026-12-05T10:00:00Z",
      released_by: "Kuba",
      recipient_name: "Ola",
      returned_accessories: [],
      returned_other: false,
      notes: null,
    },
    quality_check: null,
    return_reason: null,
  } as unknown as Snapshot;
  const section = (data: Snapshot, title: string) =>
    describeDocument("release", data).sections.find((item) => item.title === title)?.rows;

  it("D24: wybrane kroki, notatki, czas i diagnoza", () => {
    const data: Snapshot = {
      ...snapshot,
      work: [
        { activity: "repair", description: "nowa pasta", minutes: 45 },
        { activity: "testing" },
      ],
      diagnosis: { findings: "sucha pasta" },
    };
    expect(section(data, "Wykonane prace")).toEqual([
      ["Naprawa", "nowa pasta\nCzas: 45 min"],
      ["Testowanie", "wykonano"],
    ]);
    expect(section(data, "Diagnoza")).toEqual([["Ustalenia", "sucha pasta"]]);
    expect(section(data, "Zlecone usługi")).toEqual([["Naprawa", "opis"]]);
  });

  it("dokument sprzed dziennika pracy nie ma nowych części", () => {
    const titles = describeDocument("release", snapshot).sections.map((item) => item.title);
    expect(titles).not.toContain("Wykonane prace");
    expect(titles).not.toContain("Diagnoza");
  });
});

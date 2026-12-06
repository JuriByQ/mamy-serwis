import { describe, expect, it } from "vitest";
import { displayName } from "@/modules/customers/display-name";
import { describeDocument, type Snapshot } from "@/modules/documents/describe";
import { qualitySchema, releaseSchema } from "@/modules/documents/schema";

const base: Snapshot = {
  order_number: "serwis234628/2026/12/00001",
  received_at: "2026-12-05T10:00:00Z",
  issued_at: "2026-12-05T10:00:00Z",
  status: "received",
  fault_description: "nie włącza się",
  received_by: "Wiktor",
  customer: { first_name: null, last_name: null, phone: "600100200", email: null },
  device: {
    type: "laptop",
    data_policy: "preserve",
    producer: "Lenovo",
    model: null,
    serial_number: "SN1",
    operating_system: null,
    cpu: null,
    gpu: null,
    motherboard: null,
    ram: null,
    psu: null,
    disk: null,
    visual_condition: null,
    notes: "tylko dla serwisu",
    damage: [],
    damage_other: null,
    accessories: ["charger", "bag"],
    accessories_other: null,
    powers_on: null,
    has_access_lock: null,
    access_data_provided: null,
  },
  services: [{ name: "Naprawa", description: "diagnoza" }],
  parts: [],
  release: null,
  quality_check: null,
  return_reason: null,
};

const release = {
  released_at: "2026-12-06T09:00:00Z",
  released_by: "Kuba",
  recipient_name: "Jan Odbiorca",
  returned_accessories: ["charger"],
  returned_other: false,
  notes: null,
};

const flat = (doc: ReturnType<typeof describeDocument>) =>
  doc.sections.flatMap((s) => s.rows.map(([label, value]) => `${label}: ${value}`)).join("\n");

describe("displayName", () => {
  it("bez imienia i nazwiska pokazuje e-mail, potem telefon", () => {
    const none = { first_name: null, last_name: null };
    expect(displayName({ ...none, email: "a@b.test", phone: "600" })).toBe("a@b.test");
    expect(displayName({ ...none, phone: "600" })).toBe("600");
    expect(displayName({ first_name: "Ola", last_name: null })).toBe("Ola");
  });
});

describe("describeDocument", () => {
  it("T23: przyjęcie ma wymagane dane i podpisy, bez uwag wewnętrznych", () => {
    const doc = describeDocument("intake", base);
    expect(doc.title).toBe("Potwierdzenie przyjęcia");
    const text = flat(doc);
    for (const part of [
      "600100200",
      "SN1",
      "nie włącza się",
      "Naprawa",
      "zasilacz, torba",
      "Wiktor",
      "Zachować dane",
    ]) {
      expect(text).toContain(part);
    }
    expect(text).not.toContain("tylko dla serwisu");
    expect(doc.signatures).toHaveLength(2);
  });

  it("T24: wydanie pokazuje odbiorcę, kontrolę i brakujące akcesoria", () => {
    const text = flat(
      describeDocument("release", {
        ...base,
        status: "completed",
        release,
        quality_check: { employee: "Mateusz", created_at: base.received_at, notes: null },
      }),
    );
    expect(text).toContain("Jan Odbiorca");
    expect(text).toContain("Zwrócone akcesoria: zasilacz");
    expect(text).toContain("Nie zwrócono: torba");
    expect(text).toContain("Wynik: pozytywny (Mateusz)");
  });

  it("T31: zwrot po anulowaniu ma powód i pomija kontrolę", () => {
    const text = flat(
      describeDocument("release", {
        ...base,
        status: "cancelled",
        release,
        return_reason: "rezygnacja",
      }),
    );
    expect(text).toContain("Powód zwrotu: Anulowane: rezygnacja");
    expect(text).not.toContain("Wynik:");
  });
});

describe("notatki serwisu na wydruku", () => {
  const withRelease = { ...base, status: "completed" as const, release };

  it("sekcja jest tylko przy niepustych notatkach, po wykonanych pracach", () => {
    expect(flat(describeDocument("release", withRelease))).not.toContain("Notatki serwisu");
    expect(
      describeDocument("release", { ...withRelease, notes: [] }).sections.map((s) => s.title),
    ).not.toContain("Notatki serwisu");
    const doc = describeDocument("release", {
      ...withRelease,
      work: [{ activity: "repair", description: "lut" }],
      notes: [
        { activity: "repair", points: ["wymieniona pasta", "sprawdzone zasilanie"] },
        { activity: "testing", points: ["test 1 h"] },
      ],
    });
    const titles = doc.sections.map((s) => s.title);
    expect(titles.indexOf("Notatki serwisu")).toBe(titles.indexOf("Wykonane prace") + 1);
    const notes = doc.sections.find((s) => s.title === "Notatki serwisu")!;
    expect(notes.rows).toEqual([
      ["Naprawa", "• wymieniona pasta\n• sprawdzone zasilanie"],
      ["Testowanie", "• test 1 h"],
    ]);
  });

  it("przyjęcie nie ma notatek", () => {
    const doc = describeDocument("intake", {
      ...base,
      notes: [{ activity: "repair", points: ["x"] }],
    });
    expect(doc.sections.map((s) => s.title)).not.toContain("Notatki serwisu");
  });
});

describe("formularze wydania", () => {
  const guid = "00000000-0000-4000-8000-000000000001";

  it("kontrola wymaga sprawdzającego", () => {
    expect(qualitySchema.safeParse({ employee_id: "" }).success).toBe(false);
    expect(qualitySchema.parse({ employee_id: guid }).device_tested).toBe(false);
  });

  it("wydanie wymaga osoby wydającej i odbierającej", () => {
    const result = releaseSchema.safeParse({ employee_id: "", recipient_name: " " });
    expect(result.error?.issues).toHaveLength(2);
  });
});

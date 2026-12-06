import { describe, expect, it } from "vitest";
import { customerChanges } from "@/modules/customers/changes";
import { timeline, type TimelineSource } from "@/modules/orders/timeline";

const at = (time: string) => `2026-12-05T${time}+00:00`;
const kuba = { name: "Kuba" };

const empty: TimelineSource = {
  status: "received",
  receiver: { name: "Wiktor" },
  order_status_history: [
    { id: 1, from_status: null, to_status: "received", reason: null, created_at: at("09:00:00") },
  ],
  order_assignments: [],
  diagnostics: [],
  work_logs: [],
  note_points: [],
  customer_messages: [],
  quality_checks: [],
  order_releases: null,
  documents: [],
};

const titles = (source: Partial<TimelineSource>) =>
  timeline({ ...empty, ...source }).map((event) => event.title);

describe("D26: oś czasu zlecenia", () => {
  it("zaczyna od przyjęcia", () => {
    expect(titles({})).toEqual(["Przyjęcie (przyjął: Wiktor)"]);
  });

  it("składa wszystkie zdarzenia od najstarszego", () => {
    const source: Partial<TimelineSource> = {
      status: "completed",
      order_status_history: [
        ...empty.order_status_history,
        {
          id: 2,
          from_status: "received",
          to_status: "waiting_diagnostics",
          reason: "pilne",
          created_at: at("10:00:00"),
        },
      ],
      order_assignments: [
        { id: 1, assigned_at: at("09:00:00"), unassigned_at: null, employees: kuba },
      ],
      documents: [{ id: "d1", type: "intake", version: 1, created_at: at("09:00:00") }],
      diagnostics: [
        {
          id: "r1",
          result: "repairable",
          findings: "zwarcie",
          corrects_id: null,
          created_at: at("11:00:00"),
          employees: kuba,
        },
      ],
      work_logs: [
        {
          id: "w2",
          activity: "repair",
          description: "po poprawce",
          minutes: 25,
          corrects_id: "w1",
          created_at: at("13:00:00"),
          employees: kuba,
        },
        {
          id: "w1",
          activity: "repair",
          description: "pierwsza wersja",
          minutes: null,
          corrects_id: null,
          created_at: at("12:00:00"),
          employees: kuba,
        },
      ],
    };
    const events = timeline({ ...empty, ...source });
    expect(events.map((event) => event.title)).toEqual([
      "Przyjęcie (przyjął: Wiktor)",
      "Technik: Kuba",
      "Dokument: Potwierdzenie przyjęcia, wersja 1",
      "Status: Przyjęte → Oczekuje na diagnostykę",
      "Diagnostyka: Możliwa naprawa (Kuba)",
      "Dziennik: Naprawa (Kuba)",
      "Dziennik, korekta: Naprawa, 25 min (Kuba)",
    ]);
    expect(events[3]!.detail).toBe("pilne");
    expect(events[4]!.detail).toBe("zwarcie");
    expect(events[5]!.detail).toBe("pierwsza wersja");
    expect(new Set(events.map((event) => event.key)).size).toBe(events.length);
  });

  it("zdarzenia z jednej transakcji (ten sam czas) układa według rodzaju", () => {
    expect(
      titles({
        status: "completed",
        order_status_history: [
          ...empty.order_status_history,
          {
            id: 2,
            from_status: "ready_for_pickup",
            to_status: "completed",
            reason: null,
            created_at: at("15:00:00.000100"),
          },
        ],
        order_releases: {
          id: "x",
          released_at: at("15:00:00.000100"),
          recipient_name: "Jan",
          notes: null,
          employees: { name: "Wiktor" },
        },
        documents: [{ id: "d", type: "release", version: 1, created_at: at("15:00:00.000100") }],
        quality_checks: [
          { id: "q", passed: true, notes: "ok", created_at: at("14:00:00"), employees: kuba },
        ],
      }),
    ).toEqual([
      "Przyjęcie (przyjął: Wiktor)",
      "Kontrola jakości: zaliczona (Kuba)",
      "Wydanie (wydał: Wiktor, odebrał: Jan)",
      "Status: Gotowe do odbioru → Wydane klientowi",
      "Dokument: Potwierdzenie wydania, wersja 1",
    ]);
  });

  it("kontrolę jakości pokazuje przed zmianą statusu, którą wywołała", () => {
    expect(
      titles({
        status: "in_progress",
        order_status_history: [
          ...empty.order_status_history,
          {
            id: 2,
            from_status: "quality_check",
            to_status: "in_progress",
            reason: null,
            created_at: at("10:00:00.000100"),
          },
        ],
        // `clock_timestamp()` jest o ułamek późniejszy niż `now()` historii.
        quality_checks: [
          { id: "q", passed: false, notes: null, created_at: at("10:00:00.004"), employees: kuba },
        ],
      }).slice(1),
    ).toEqual(["Kontrola jakości: niezaliczona (Kuba)", "Status: Kontrola jakości → W realizacji"]);
  });

  it("osobne operacje z jednej sekundy zostają w kolejności czasu", () => {
    expect(
      titles({
        status: "cancelled",
        order_status_history: [
          ...empty.order_status_history,
          {
            id: 2,
            from_status: "received",
            to_status: "cancelled",
            reason: null,
            created_at: at("09:00:00.300"),
          },
        ],
        documents: [{ id: "d", type: "intake", version: 1, created_at: at("09:00:00") }],
        order_releases: {
          id: "x",
          released_at: at("09:00:00.600"),
          recipient_name: "Jan",
          notes: null,
          employees: kuba,
        },
      }),
    ).toEqual([
      "Przyjęcie (przyjął: Wiktor)",
      "Dokument: Potwierdzenie przyjęcia, wersja 1",
      "Status: Przyjęte → Anulowane",
      "Zwrot sprzętu (wydał: Kuba, odebrał: Jan)",
    ]);
  });

  it("zmiana technika to jedno zdarzenie, zdjęcie jest osobne", () => {
    expect(
      titles({
        order_assignments: [
          {
            id: 1,
            assigned_at: at("10:00:00"),
            unassigned_at: at("11:00:00.000100"),
            employees: kuba,
          },
          {
            id: 2,
            assigned_at: at("11:00:00.000300"),
            unassigned_at: at("12:00:00"),
            employees: { name: "Mateusz" },
          },
        ],
      }).slice(1),
    ).toEqual(["Technik: Kuba", "Technik: Mateusz", "Technik zdjęty: Mateusz"]);
  });

  it("przy anulowanym pisze o zwrocie, a niezaliczoną kontrolę nazywa wprost", () => {
    const events = titles({
      status: "cancelled",
      quality_checks: [
        { id: "q", passed: false, notes: null, created_at: at("10:00:00"), employees: kuba },
      ],
      order_releases: {
        id: "x",
        released_at: at("11:00:00"),
        recipient_name: "Jan",
        notes: null,
        employees: kuba,
      },
    });
    expect(events).toContain("Kontrola jakości: niezaliczona (Kuba)");
    expect(events).toContain("Zwrot sprzętu (wydał: Kuba, odebrał: Jan)");
  });
});

describe("D26: zmiany na karcie klienta", () => {
  const entry = (id: number, action: string, columns: string[]) => ({
    id,
    action,
    created_at: at("10:00:00"),
    details: { columns },
  });

  it("nazywa pola po polsku i pomija techniczne", () => {
    expect(
      customerChanges([
        entry(3, "update", ["phone", "phone_normalized", "updated_at"]),
        entry(2, "update", ["updated_at"]),
        entry(1, "insert", []),
      ]).map((change) => change.text),
    ).toEqual(["Zmieniono: Telefon", "Dodano klienta"]);
  });
});

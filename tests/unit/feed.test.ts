import { describe, expect, it } from "vitest";
import { feed, FEED_FILTERS, readFeedFilter } from "@/modules/orders/feed";
import { feedMoment } from "@/modules/orders/feed-moment";
import { timeline, type TimelineSource } from "@/modules/orders/timeline";

const at = (time: string) => `2026-12-05T${time}+00:00`;
const kuba = { name: "Kuba" };

const source: TimelineSource = {
  status: "in_progress",
  receiver: kuba,
  order_status_history: [
    { id: 1, from_status: null, to_status: "received", reason: null, created_at: at("09:00:00") },
  ],
  order_assignments: [],
  diagnostics: [
    {
      id: "r1",
      result: "repairable",
      findings: "zwarcie",
      corrects_id: null,
      created_at: at("10:00:00"),
      employees: kuba,
    },
  ],
  work_logs: [
    {
      id: "w1",
      activity: "repair",
      description: "lut",
      minutes: 30,
      corrects_id: null,
      created_at: at("11:00:00"),
      employees: kuba,
    },
  ],
  note_points: [],
  customer_messages: [],
  quality_checks: [],
  order_releases: null,
  documents: [{ id: "d1", type: "intake", version: 1, created_at: at("12:00:00") }],
};

describe("feed", () => {
  it("domyślnie pokazuje najnowsze na górze", () => {
    expect(feed(source)).toEqual([...timeline(source)].reverse());
    expect(feed(source)[0]!.kind).toBe("document");
  });

  it("„od najstarszego” to dotychczasowa oś czasu", () => {
    expect(feed(source, { oldestFirst: true })).toEqual(timeline(source));
  });

  it("filtry rozdzielają prace, diagnozy i zmiany", () => {
    const ids = (filter: keyof typeof FEED_FILTERS) =>
      feed(source, { filter, oldestFirst: true }).map((e) => [e.kind, e.sourceId]);
    expect(ids("prace")).toEqual([["work", "w1"]]);
    expect(ids("diagnozy")).toEqual([["diagnosis", "r1"]]);
    expect(ids("zmiany")).toEqual([
      ["intake", "1"],
      ["document", "d1"],
    ]);
  });

  it("notatki: jedno zdarzenie na czynność i osobne zdarzenie dla wycofania", () => {
    const point = (
      id: string,
      activity: "repair" | "testing",
      time: string,
      withdrawn: string | null = null,
    ) => ({
      id,
      activity,
      body: `treść ${id}`,
      created_at: at(time),
      withdrawn_at: withdrawn ? at(withdrawn) : null,
    });
    const withNotes: TimelineSource = {
      ...source,
      note_points: [
        point("a", "repair", "11:10:00"),
        point("b", "repair", "11:20:00"),
        point("c", "repair", "11:30:00", "11:40:00"),
        point("d", "testing", "11:15:00"),
      ],
    };
    const notes = feed(withNotes, { filter: "notatki", oldestFirst: true });
    expect(notes.map((event) => [event.title, event.detail, event.at])).toEqual([
      ["Notatka: Testowanie", "• treść d", at("11:15:00")],
      ["Notatka: Naprawa", "• treść a\n• treść b", at("11:20:00")],
      ["Wycofano punkt notatki: Naprawa", "treść c", at("11:40:00")],
    ]);
    // Bez punktów nie ma zdarzeń; notatki nie wchodzą do „Zmian”.
    expect(feed(source, { filter: "notatki" })).toEqual([]);
    expect(feed(withNotes, { filter: "zmiany" }).some((event) => event.kind === "note")).toBe(
      false,
    );
  });

  it("komunikaty dla klienta: szkic, publikacja i wycofanie to osobne zdarzenia", () => {
    const withMessages: TimelineSource = {
      ...source,
      customer_messages: [
        {
          id: "m1",
          body: "Część w drodze",
          corrects_id: null,
          created_at: at("11:10:00"),
          published_at: at("11:20:00"),
          withdrawn_at: at("11:30:00"),
        },
        {
          id: "m2",
          body: "Część dotarła",
          corrects_id: "m1",
          created_at: at("11:15:00"),
          published_at: null,
          withdrawn_at: null,
        },
      ],
    };
    const events = feed(withMessages, { filter: "klient", oldestFirst: true });
    expect(events.map((event) => event.title)).toEqual([
      "Komunikat dla klienta: szkic",
      "Komunikat dla klienta: poprawka (szkic)",
      "Komunikat dla klienta: opublikowano",
      "Komunikat dla klienta: wycofano",
    ]);
    expect(feed(source, { filter: "klient" })).toEqual([]);
  });

  it("odrzuca nieznany filtr", () => {
    expect(readFeedFilter("prace")).toBe("prace");
    expect(readFeedFilter("x")).toBeUndefined();
    expect(readFeedFilter("toString")).toBeUndefined();
    expect(readFeedFilter(["prace"])).toBeUndefined();
  });
});

describe("feedMoment", () => {
  const now = new Date("2026-12-06T10:00:00Z");

  it("dla dzisiejszego dnia w Warszawie pisze „dziś” i godzinę", () => {
    expect(feedMoment("2026-12-06T11:10:00Z", now)).toBe("dziś 12:10");
    expect(feedMoment("2026-12-05T23:30:00Z", now)).toBe("dziś 00:30");
  });

  it("starsze dni mają datę, a inny rok także rok", () => {
    expect(feedMoment("2026-12-05T15:40:00Z", now)).toBe("5 gru 16:40");
    expect(feedMoment("2025-12-05T15:40:00Z", now)).toBe("5 gru 2025 16:40");
  });
});

import { describe, expect, it } from "vitest";
import { feed, FEED_FILTERS, readFeedFilter } from "@/modules/orders/feed";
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

  it("odrzuca nieznany filtr", () => {
    expect(readFeedFilter("prace")).toBe("prace");
    expect(readFeedFilter("x")).toBeUndefined();
    expect(readFeedFilter("toString")).toBeUndefined();
    expect(readFeedFilter(["prace"])).toBeUndefined();
  });
});

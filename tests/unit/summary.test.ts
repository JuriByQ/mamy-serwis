import { describe, expect, it } from "vitest";
import { feed } from "@/modules/orders/feed";
import { orderSummary } from "@/modules/orders/summary";
import { timeline, type TimelineSource } from "@/modules/orders/timeline";
import type { SessionRow } from "@/modules/work-logs/sessions";

const ola = { name: "Ola" };
const NOW = Date.parse("2026-12-06T12:00:00Z");

const session = (patch: Partial<SessionRow>): SessionRow => ({
  id: "s1",
  activity: "repair",
  elapsed_seconds: 1800,
  running_since: null,
  closed_at: null,
  work_log_id: null,
  employees: ola,
  work_timer_segments: [
    {
      id: 1,
      started_at: "2026-12-06T09:00:00Z",
      ended_at: "2026-12-06T09:30:00Z",
      source: "timer",
    },
    {
      id: 2,
      started_at: "2026-12-06T08:00:00Z",
      ended_at: "2026-12-06T08:10:00Z",
      source: "historical",
    },
  ],
  ...patch,
});

const source: TimelineSource = {
  status: "in_progress",
  receiver: ola,
  order_status_history: [
    {
      id: 1,
      from_status: null,
      to_status: "received",
      reason: null,
      created_at: "2026-12-06T07:00:00Z",
    },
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

describe("E7: oś czasu", () => {
  it("odcinek pomiaru to zdarzenie z czasem trwania, czas historyczny jest pomijany", () => {
    const events = timeline({ ...source, work_sessions: [session({})] }).filter(
      (event) => event.kind === "session",
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      title: "Pomiar: Ola, Naprawa",
      detail: "trwał 30 min",
    });
  });

  it("trwający odcinek i odrzucona sesja są opisane", () => {
    const running = session({
      closed_at: "x",
      work_log_id: null,
      work_timer_segments: [
        { id: 3, started_at: "2026-12-06T10:00:00Z", ended_at: null, source: "timer" },
      ],
    });
    const [event] = timeline({ ...source, work_sessions: [running] }).filter(
      (item) => item.kind === "session",
    );
    expect(event).toMatchObject({ title: "Pomiar: Ola, Naprawa (odrzucony)", detail: "trwa" });
  });

  it("pomiar należy do filtra „Prace”, usunięcie do „Zmiany”", () => {
    const full = {
      ...source,
      work_sessions: [session({})],
      deletion: { deleted_at: "2026-12-06T11:00:00Z", reason: "pomyłka" },
    };
    expect(feed(full, { filter: "prace" }).map((event) => event.kind)).toEqual(["session"]);
    const changes = feed(full, { filter: "zmiany" });
    expect(changes.find((event) => event.kind === "deletion")).toMatchObject({
      title: "Zlecenie usunięte",
      detail: "pomyłka",
    });
  });
});

describe("E7: podsumowanie realizacji", () => {
  const base = {
    diagnostics: [],
    work_logs: [],
    note_points: [],
    customer_messages: [],
    documents: [],
  };

  it("puste zlecenie nie zmyśla danych", () => {
    expect(Object.fromEntries(orderSummary(base, [], NOW))).toEqual({
      Diagnoza: "brak",
      "Czas pracy": "brak zapisanego czasu",
      "Wpisy w dzienniku": "0",
      "Punkty notatek": "0",
      "Komunikaty dla klienta": "brak",
      Dokumenty: "0",
    });
  });

  it("czas pracy liczy trwającą sesję i podaje liczbę techników i sesji", () => {
    const running = session({
      elapsed_seconds: 600,
      running_since: new Date(NOW - 60_000).toISOString(),
    });
    const rows = Object.fromEntries(orderSummary(base, [running], NOW));
    expect(rows["Czas pracy"]).toBe("11 min (technicy: 1, sesje: 1)");
  });
});

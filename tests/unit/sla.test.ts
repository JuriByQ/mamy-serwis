import { describe, expect, it } from "vitest";
import { feed } from "@/modules/orders/feed";
import { timeline, type TimelineSource } from "@/modules/orders/timeline";
import { formatDuration, slaBadge, type OrderTimes } from "@/modules/sla/sla";

const times = (patch: Partial<OrderTimes> = {}): OrderTimes => ({
  order_id: "o1",
  priority: "normal",
  received_at: "2026-12-05T09:00:00+00:00",
  sla_end: null,
  closed_at: null,
  calendar_seconds: 7200,
  work_seconds: 1800,
  paused_seconds: 0,
  sla_seconds: 7200,
  sla_running: true,
  paused_reason: null,
  limit_seconds: null,
  sla_breached: null,
  ...patch,
});

describe("formatDuration", () => {
  it.each([
    [0, "mniej niż minuta"],
    [59, "mniej niż minuta"],
    [60, "1 min"],
    [3600, "1 godz."],
    [3 * 3600 + 5 * 60, "3 godz. 5 min"],
    [86400, "1 dzień"],
    [2 * 86400 + 4 * 3600, "2 dni 4 godz."],
    [-5, "mniej niż minuta"],
  ])("%i s → %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe("slaBadge", () => {
  it("bez danych nie pokazuje nic", () => {
    expect(slaBadge(null)).toBeNull();
  });
  it("trwające SLA pokazuje czas bez pauz", () => {
    expect(slaBadge(times())).toEqual({ text: "SLA: 2 godz.", tone: "grey" });
  });
  it("pauza ma własny znacznik z powodem", () => {
    expect(slaBadge(times({ paused_reason: "waiting_parts" }))).toEqual({
      text: "SLA wstrzymane: czeka na części",
      tone: "amber",
    });
  });
  it("przekroczenie tylko przy ustalonym limicie", () => {
    expect(slaBadge(times({ limit_seconds: 3600, sla_breached: true }))?.tone).toBe("red");
    expect(slaBadge(times({ sla_breached: null }))?.tone).toBe("grey");
  });
  it("zakończone SLA jest opisane jako zakończone", () => {
    expect(slaBadge(times({ sla_running: false }))?.text).toBe("SLA zakończone: 2 godz.");
  });
});

describe("pauzy SLA w Przebiegu", () => {
  const at = (time: string) => `2026-12-05T${time}+00:00`;
  const base: TimelineSource = {
    status: "in_progress",
    receiver: { name: "Kuba" },
    order_status_history: [
      { id: 1, from_status: null, to_status: "received", reason: null, created_at: at("09:00:00") },
      {
        id: 2,
        from_status: "diagnostics",
        to_status: "waiting_customer",
        reason: "pytamy",
        created_at: at("10:00:00"),
      },
      {
        id: 3,
        from_status: "waiting_customer",
        to_status: "cancelled",
        reason: "rezygnacja",
        created_at: at("12:00:00"),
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
  const paused = { id: 7, pause_reason: "waiting_customer" as const, paused_at: at("10:00:00") };
  const titles = (source: TimelineSource) =>
    timeline(source)
      .filter((event) => event.kind === "sla")
      .map((event) => event.title);

  it("pokazuje wstrzymanie, a wznowienie tylko gdy zlecenie trwa dalej", () => {
    expect(titles({ ...base, sla_pauses: [{ ...paused, resumed_at: at("12:00:00") }] })).toEqual([
      "SLA wstrzymane: czeka na klienta",
    ]);
    const resumed = { ...base, sla_pauses: [{ ...paused, resumed_at: at("11:00:00") }] };
    expect(titles(resumed)).toEqual(["SLA wstrzymane: czeka na klienta", "SLA wznowione"]);
  });

  it("zdarzenia SLA należą do filtra „Zmiany”", () => {
    const source = { ...base, sla_pauses: [{ ...paused, resumed_at: null }] };
    expect(feed(source, { filter: "zmiany" }).some((event) => event.kind === "sla")).toBe(true);
    expect(feed(source, { filter: "prace" })).toHaveLength(0);
  });

  it("w tej samej chwili zmiana statusu jest przed wstrzymaniem SLA", () => {
    const source = { ...base, sla_pauses: [{ ...paused, resumed_at: null }] };
    const kinds = timeline(source).map((event) => event.kind);
    expect(kinds.indexOf("status")).toBeLessThan(kinds.indexOf("sla"));
  });
});

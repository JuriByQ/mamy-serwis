import { describe, expect, it } from "vitest";
import { orderActions, stageIndex, STAGES, visibleForm, type Report } from "@/modules/orders/stage";
import { offered, STATUS_LABELS, type OrderStatus } from "@/modules/orders/status";

const statuses = Object.keys(STATUS_LABELS) as OrderStatus[];
const actions = (status: OrderStatus, report: Report = "none", released = false) => {
  const { primary, menu } = orderActions({ status, report, released });
  return [primary, ...menu];
};

describe("orderActions", () => {
  it.each(statuses)("%s: dokładnie przejścia z offered()", (status) => {
    for (const report of ["none", "no_fault", "other"] as const) {
      const targets = actions(status, report).flatMap((a) => (a.kind === "status" ? [a.to] : []));
      expect(targets.sort()).toEqual([...offered(status, report === "no_fault")].sort());
    }
  });

  const cancel = "Anuluj zlecenie";
  const parts = "Czekam na części";
  const client = "Czekam na decyzję klienta";
  const hopeless = "Naprawa nieopłacalna";
  const repair = "Rozpocznij naprawę";
  const check = "Przekaż do kontroli";
  const diagnose = "Dodaj diagnozę";

  it.each<[OrderStatus, Report, string, string[]]>([
    ["received", "none", "Przekaż do diagnostyki", [cancel]],
    ["waiting_diagnostics", "none", "Rozpocznij diagnostykę", [cancel]],
    ["diagnostics", "none", diagnose, [parts, client, repair, hopeless, cancel]],
    ["diagnostics", "other", repair, [parts, client, hopeless, cancel, diagnose]],
    ["diagnostics", "no_fault", check, [parts, client, repair, hopeless, cancel, diagnose]],
    ["waiting_customer", "none", "Klient się zgodził: napraw", [hopeless, cancel]],
    ["waiting_parts", "none", "Części dotarły: napraw", [cancel]],
    ["in_progress", "none", check, [parts, client, cancel]],
    ["quality_check", "none", "Wykonaj kontrolę", ["Wróć do naprawy", cancel]],
    ["ready_for_pickup", "none", "Wydaj sprzęt", []],
    ["cancelled", "none", "Zwróć sprzęt", []],
    ["uneconomical", "none", "Zwróć sprzęt", []],
    ["completed", "none", "Drukuj dokument wydania", []],
  ])("%s przy raporcie %s: „%s”", (status, report, primary, menu) => {
    expect(actions(status, report).map((a) => a.label)).toEqual([primary, ...menu]);
  });

  it("po wydaniu anulowanego zlecenia zostaje tylko wydruk", () => {
    expect(actions("cancelled", "none", true)).toEqual([
      { kind: "document", label: "Drukuj dokument wydania" },
    ]);
  });

  it("diagnoza, kontrola i wydanie otwierają formularz", () => {
    expect(actions("diagnostics")[0]).toEqual({ kind: "form", form: "diagnoza", label: diagnose });
    expect(actions("quality_check")[0]).toMatchObject({ kind: "form", form: "kontrola" });
    expect(actions("ready_for_pickup")[0]).toMatchObject({ kind: "form", form: "wydanie" });
  });
});

describe("stageIndex", () => {
  it("pięć etapów obejmuje wszystkie statusy poza zakończeniem bez naprawy", () => {
    expect(STAGES.map((stage) => stage.label)).toEqual([
      "Przyjęte",
      "Diagnoza",
      "Naprawa",
      "Kontrola",
      "Odbiór",
    ]);
    expect(stageIndex("waiting_parts")).toBe(2);
    expect(stageIndex("completed")).toBe(4);
    expect(statuses.filter((status) => stageIndex(status) === null)).toEqual([
      "cancelled",
      "uneconomical",
    ]);
  });
});

describe("visibleForm", () => {
  it.each<[unknown, OrderStatus, boolean, string | null]>([
    ["praca", "in_progress", false, "praca"],
    ["diagnoza", "received", false, "diagnoza"],
    ["praca", "completed", true, null],
    ["diagnoza", "cancelled", false, null],
    ["kontrola", "quality_check", false, "kontrola"],
    ["kontrola", "in_progress", false, null],
    ["wydanie", "ready_for_pickup", false, "wydanie"],
    ["wydanie", "cancelled", false, "wydanie"],
    ["wydanie", "cancelled", true, null],
    ["wydanie", "in_progress", false, null],
    ["x", "in_progress", false, null],
    [undefined, "in_progress", false, null],
  ])("%s przy %s (wydane: %s) → %s", (value, status, released, expected) => {
    expect(visibleForm(value, status, released)).toBe(expected);
  });
});

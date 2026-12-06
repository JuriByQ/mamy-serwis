import { describe, expect, it } from "vitest";
import { readFilters } from "@/modules/orders/filters";
import {
  attentionFilter,
  inProgressFilter,
  ordersHref,
  readKind,
  readMode,
  resolveView,
  feedFilterFor,
} from "@/modules/orders/views";

const f = (patch = {}) => ({ q: "", ...patch });

describe("widoki i adresy listy zleceń", () => {
  it("domyślnie otwarte", () => expect(resolveView(f(), "lista")).toBe("otwarte"));
  it("szukanie i filtr statusu obejmują zamknięte", () => {
    expect(resolveView(f({ q: "abc" }), "lista")).toBeUndefined();
    expect(resolveView(f({ status: "completed" }), "lista")).toBeUndefined();
  });
  it("kolejki techników są otwarte także przy szukaniu", () =>
    expect(resolveView(f({ q: "abc" }), "technicy")).toBe("otwarte"));
  it("jawny widok wygrywa", () =>
    expect(resolveView(f({ q: "a", view: "zwrot" }), "lista")).toBe("zwrot"));
  it("śmieci w adresie są pomijane", () => {
    expect(readFilters({ widok: "x" }).view).toBeUndefined();
    expect(readMode("x")).toBe("lista");
  });
  it("adres zachowuje szukanie i filtry", () =>
    expect(ordersHref(f({ q: "a b", priority: "urgent" }), "technicy", { view: "odbior" })).toBe(
      "/zlecenia?q=a+b&widok=odbior&priorytet=urgent&tryb=technicy",
    ));
  it("adres bez parametrów", () => expect(ordersHref(f(), "lista")).toBe("/zlecenia"));
  it("filtr „Przebiegu” z listy", () => {
    expect(feedFilterFor("diagnostyka", undefined)).toBe("diagnozy");
    expect(feedFilterFor(undefined, "in_progress")).toBe("prace");
    expect(feedFilterFor("otwarte", undefined)).toBeUndefined();
  });
  it("wymaga reakcji: bez technika, pilne albo po terminie", () =>
    expect(attentionFilter("2026-12-06")).toBe(
      "assigned_technician.is.null,priority.eq.urgent," +
        "and(due_date.lt.2026-12-06,status.not.in.(ready_for_pickup,completed,cancelled,uneconomical))",
    ));
  it("w toku: dopełnienie terminu", () =>
    expect(inProgressFilter("2026-12-06")).toBe(
      "due_date.is.null,due_date.gte.2026-12-06," +
        "status.in.(ready_for_pickup,completed,cancelled,uneconomical)",
    ));
});

describe("tryb „Aktywność”", () => {
  it("domyślnie diagnozy, śmieci pomijane", () => {
    expect(readKind(undefined)).toBe("raporty");
    expect(readKind("x")).toBe("raporty");
    expect(readKind("prace")).toBe("prace");
  });
});

import { describe, expect, it } from "vitest";
import {
  appendTemplate,
  CATEGORIES,
  forcedVisibility,
  pickable,
  type Template,
} from "@/modules/templates/templates";

const template = (id: string, extra: Partial<Template> = {}): Template => ({
  id,
  name: `Szablon ${id}`,
  body: `Treść ${id}`,
  category: "service_actions",
  visibility: "internal",
  is_active: true,
  ...extra,
});

describe("szablony", () => {
  it("wybierak pomija wyłączone i filtruje po kategorii oraz po nazwie lub treści", () => {
    const all = [
      template("a"),
      template("b", { is_active: false }),
      template("c", { category: "diagnostics", body: "Wymiana dysku" }),
    ];
    expect(pickable(all, {}).map((t) => t.id)).toEqual(["a", "c"]);
    expect(pickable(all, { category: "diagnostics" }).map((t) => t.id)).toEqual(["c"]);
    expect(pickable(all, { query: " DYSKU " }).map((t) => t.id)).toEqual(["c"]);
    expect(pickable(all, { query: "szablon a" }).map((t) => t.id)).toEqual(["a"]);
  });

  it("pole widoczne dla klienta dostaje tylko szablony „dla klienta”", () => {
    const all = [template("a"), template("b", { visibility: "public" })];
    expect(pickable(all, { publicOnly: true }).map((t) => t.id)).toEqual(["b"]);
  });

  it("polskie litery nie psują wyszukiwania", () => {
    expect(pickable([template("a", { name: "Żółć" })], { query: "żÓŁć" })).toHaveLength(1);
  });

  it("wstawienie dopisuje kopię na końcu pola i pilnuje limitu", () => {
    expect(appendTemplate("", "Tekst", 300, false)).toBe("Tekst");
    expect(appendTemplate("Był  ", "Tekst", null, false)).toBe("Był Tekst");
    expect(appendTemplate("Był", "Tekst", null, true)).toBe("Był\nTekst");
    expect(appendTemplate("a".repeat(298), "bb", 300, false)).toBeNull();
    expect(appendTemplate("", "a".repeat(300), 300, false)).toBe("a".repeat(300));
  });

  it("kategoria komunikatów wymusza widoczność publiczną, a notatki wewnętrzną", () => {
    expect(forcedVisibility("customer_messages")).toBe("public");
    expect(forcedVisibility("internal_notes")).toBe("internal");
    expect(forcedVisibility("diagnostics")).toBeNull();
    expect(CATEGORIES).toHaveLength(5);
  });
});

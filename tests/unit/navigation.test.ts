import { describe, expect, it } from "vitest";
import { activeHref, backTarget, isOrderScreen, NAV_ITEMS, NEW_ORDER } from "@/lib/navigation";

describe("NAV_ITEMS", () => {
  it("ma cztery pozycje i osobny przycisk nowego zlecenia", () => {
    expect(NAV_ITEMS.map((item) => [item.href, item.label])).toEqual([
      ["/", "Dziś"],
      ["/zlecenia", "Zlecenia"],
      ["/klienci", "Klienci"],
      ["/ustawienia", "Ustawienia"],
    ]);
    expect(NEW_ORDER).toEqual({ href: "/zlecenia/nowe", label: "+ Nowe zlecenie" });
  });
});

describe("activeHref", () => {
  it.each([
    ["/", "/"],
    ["/klienci", "/klienci"],
    ["/klienci/abc", "/klienci"],
    ["/zlecenia", "/zlecenia"],
    ["/zlecenia/123", "/zlecenia"],
    ["/dokumenty/abc", "/zlecenia"],
    ["/ustawienia", "/ustawienia"],
  ])("dla %s wskazuje %s", (pathname, expected) => {
    expect(activeHref(pathname)).toBe(expected);
  });

  it("nie podświetla niczego dla nowego zlecenia i nieznanego adresu", () => {
    expect(activeHref("/zlecenia/nowe")).toBeNull();
    expect(activeHref("/nie-ma")).toBeNull();
    expect(activeHref("/klienci-archiwum")).toBeNull();
  });
});

describe("isOrderScreen", () => {
  it("jest prawdą tylko dla ekranu jednego zlecenia", () => {
    expect(isOrderScreen("/zlecenia/3f2b8c1e-9d4a-4b6f-a1c2-5e7d8f9a0b1c")).toBe(true);
    for (const other of [
      "/zlecenia",
      "/zlecenia/nowe",
      "/zlecenia/3f2b8c1e-9d4a-4b6f-a1c2-5e7d8f9a0b1c/inne",
      "/dokumenty/3f2b8c1e-9d4a-4b6f-a1c2-5e7d8f9a0b1c",
    ]) {
      expect(isOrderScreen(other)).toBe(false);
    }
  });
});

describe("backTarget", () => {
  it("wraca na zapamiętaną listę albo na „Dziś”", () => {
    expect(backTarget("/zlecenia?widok=wszystkie")).toEqual({
      href: "/zlecenia?widok=wszystkie",
      label: "← Zlecenia",
    });
    expect(backTarget("/")).toEqual({ href: "/", label: "← Dziś" });
  });

  it.each([null, "", "https://example.com", "//example.com", "/klienci", "/zleceniaxyz"])(
    "dla %s prowadzi na listę zleceń",
    (saved) => {
      expect(backTarget(saved)).toEqual({ href: "/zlecenia", label: "← Zlecenia" });
    },
  );
});

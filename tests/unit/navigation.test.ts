import { describe, expect, it } from "vitest";
import { activeHref, NAV_ITEMS, NEW_ORDER } from "@/lib/navigation";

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

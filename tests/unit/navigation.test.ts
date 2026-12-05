import { describe, expect, it } from "vitest";
import { activeHref, NAV_ITEMS } from "@/lib/navigation";

describe("NAV_ITEMS", () => {
  it("zawiera pozycje z roadmapy we właściwej kolejności", () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      "Dashboard",
      "Nowe zlecenie",
      "Wszystkie zlecenia",
      "Nieprzypisane",
      "Baza klientów",
      "Kolejki techników",
      "Diagnostyka",
      "Dziennik pracy",
      "Dokumenty",
      "Ustawienia",
    ]);
  });
});

describe("activeHref", () => {
  it.each([
    ["/", "/"],
    ["/klienci", "/klienci"],
    ["/klienci/abc", "/klienci"],
    ["/zlecenia", "/zlecenia"],
    ["/zlecenia/123", "/zlecenia"],
    ["/zlecenia/nowe", "/zlecenia/nowe"],
    ["/zlecenia/nieprzypisane", "/zlecenia/nieprzypisane"],
  ])("dla %s wskazuje %s", (pathname, expected) => {
    expect(activeHref(pathname)).toBe(expected);
  });

  it("nie podświetla niczego dla nieznanego adresu", () => {
    expect(activeHref("/nie-ma")).toBeNull();
    expect(activeHref("/klienci-archiwum")).toBeNull();
  });
});

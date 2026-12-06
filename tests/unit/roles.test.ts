import { describe, expect, it } from "vitest";
import { isAdmin } from "@/lib/auth/is-admin";
import { isStaff } from "@/lib/auth/roles";
import { visibleNavItems } from "@/lib/navigation";

describe("isStaff", () => {
  it.each([["admin"], ["employee"]])("przyjmuje rolę %s z app_metadata", (role) => {
    expect(isStaff({ app_metadata: { role } })).toBe(true);
  });

  it.each([
    ["brak użytkownika", null],
    ["niezdefiniowany użytkownik", undefined],
    ["brak metadanych", {}],
    ["nieznana rola", { app_metadata: { role: "technik" } }],
    ["rola pracownika tylko w edytowalnym user_metadata", { user_metadata: { role: "employee" } }],
    ["rola admina tylko w edytowalnym user_metadata", { user_metadata: { role: "admin" } }],
  ])("odrzuca: %s", (_name, user) => {
    expect(isStaff(user)).toBe(false);
  });

  it("pracownik nie jest adminem", () => {
    expect(isAdmin({ app_metadata: { role: "employee" } })).toBe(false);
  });
});

describe("visibleNavItems", () => {
  it("admin widzi Ustawienia", () => {
    expect(visibleNavItems(true).map((item) => item.href)).toContain("/ustawienia");
  });

  it("pracownik też widzi Ustawienia (szablony), a zawartość admina ukrywa strona", () => {
    expect(visibleNavItems(false).map((item) => item.href)).toEqual([
      "/",
      "/zlecenia",
      "/klienci",
      "/ustawienia",
    ]);
  });
});

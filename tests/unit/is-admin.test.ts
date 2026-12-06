import { describe, expect, it } from "vitest";
import { isAdmin } from "@/lib/auth/is-admin";

describe("isAdmin", () => {
  it("przyjmuje rolę admin z app_metadata", () => {
    expect(isAdmin({ app_metadata: { role: "admin" } })).toBe(true);
  });

  it.each([
    ["brak użytkownika", null],
    ["niezdefiniowany użytkownik", undefined],
    ["brak metadanych", {}],
    ["inna rola", { app_metadata: { role: "technik" } }],
    ["rola tylko w edytowalnym user_metadata", { user_metadata: { role: "admin" } }],
  ])("odrzuca: %s", (_name, user) => {
    expect(isAdmin(user)).toBe(false);
  });
});

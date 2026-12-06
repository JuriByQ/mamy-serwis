import { describe, expect, it } from "vitest";
import { registerSchema } from "@/modules/auth/register-schema";

const valid = {
  email: "Ola@Example.com ",
  password: "dlugie-haslo-123",
  confirm: "dlugie-haslo-123",
};

describe("registerSchema", () => {
  it("przyjmuje poprawne dane i czyści adres", () => {
    expect(registerSchema.parse(valid)).toEqual({
      email: "ola@example.com",
      password: "dlugie-haslo-123",
    });
  });

  it.each([
    ["zły adres", { ...valid, email: "nie-adres" }, "Podaj poprawny adres e-mail."],
    [
      "krótkie hasło",
      { ...valid, password: "krotkie", confirm: "krotkie" },
      "Hasło ma mieć co najmniej 12 znaków.",
    ],
    [
      "za długie hasło",
      { ...valid, password: "a".repeat(201), confirm: "a".repeat(201) },
      "Hasło ma najwyżej 200 znaków.",
    ],
    ["różne hasła", { ...valid, confirm: "inne-haslo-1234" }, "Hasła nie są takie same."],
  ])("odrzuca: %s", (_name, input, message) => {
    const result = registerSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

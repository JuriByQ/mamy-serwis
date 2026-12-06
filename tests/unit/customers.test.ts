import { describe, expect, it } from "vitest";
import { normalizePhone } from "@/modules/customers/phone";
import { customerSchema } from "@/modules/customers/schema";
import { parseSearch } from "@/modules/customers/search";

describe("normalizePhone", () => {
  it.each([
    "600100200",
    "600 100 200",
    "600-100-200",
    "(600) 100.200",
    "+48 600 100 200",
    "0048600100200",
    "48600100200",
  ])("%s daje 600100200", (input) => {
    expect(normalizePhone(input)).toBe("600100200");
  });

  it("zachowuje zagraniczny numer kierunkowy", () => {
    expect(normalizePhone("+49 30 1234567")).toBe("49301234567");
    expect(normalizePhone("0049 30 1234567")).toBe("49301234567");
  });

  it("nie obcina 48 z krajowego numeru", () => {
    expect(normalizePhone("486001002")).toBe("486001002");
  });

  it.each(["", "  ", "12", "abc", "600 100 200 wew. 5", "1234567890123456", "600+100200"])(
    "odrzuca „%s”",
    (input) => {
      expect(normalizePhone(input)).toBeNull();
    },
  );
});

describe("customerSchema", () => {
  const valid = {
    first_name: "",
    last_name: " Nowak ",
    phone: " +48 600 100 200 ",
    email: "",
    notes: "",
  };

  it("przycina pola, puste zamienia na null i dodaje numer znormalizowany", () => {
    expect(customerSchema.parse(valid)).toEqual({
      first_name: null,
      last_name: "Nowak",
      phone: "+48 600 100 200",
      phone_normalized: "600100200",
      email: null,
      notes: null,
    });
  });

  it.each([
    ["first_name", "Ola"],
    ["last_name", "Nowak"],
    ["phone", "600100200"],
    ["email", "ola@example.test"],
  ])("D20: wystarczy samo pole %s", (field, value) => {
    const empty = { first_name: "", last_name: "", phone: "", email: "", notes: "" };
    const result = customerSchema.safeParse({ ...empty, [field]: value });
    expect(result.success).toBe(true);
    if (field !== "phone") expect(result.data?.phone_normalized).toBeNull();
  });

  it("D20: same uwagi nie wystarczą", () => {
    const result = customerSchema.safeParse({
      first_name: " ",
      last_name: "",
      phone: "",
      email: "",
      notes: "coś",
    });
    expect(result.error?.issues[0]?.message).toContain("co najmniej jedno");
  });

  it.each([
    ["phone", "brak"],
    ["email", "to-nie-adres"],
    ["notes", "x".repeat(2001)],
  ])("odrzuca błędne pole %s", (field, value) => {
    const result = customerSchema.safeParse({ ...valid, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path[0]).toBe(field);
  });
});

describe("parseSearch", () => {
  it("pusta fraza pokazuje wszystkich", () => {
    expect(parseSearch("  ")).toEqual({ kind: "all" });
  });

  it("cyfry to szukanie po fragmencie telefonu", () => {
    expect(parseSearch("100-200")).toEqual({ kind: "phone", digits: "100200" });
    expect(parseSearch("+48 600 100")).toEqual({ kind: "phone", digits: "600100" });
  });

  it("litery to szukanie po nazwisku", () => {
    expect(parseSearch(" Łukasz ")).toEqual({ kind: "name", pattern: "%Łukasz%" });
  });

  it("znaki wieloznaczne są traktowane dosłownie", () => {
    expect(parseSearch("a%b_c\\d*")).toEqual({ kind: "name", pattern: "%a\\%b\\_c\\\\d%" });
  });
});

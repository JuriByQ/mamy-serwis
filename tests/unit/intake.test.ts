import { describe, expect, it } from "vitest";
import { ACCESSORIES, DAMAGE } from "@/modules/devices/options";
import { deviceSchema } from "@/modules/devices/schema";
import { intakeSchema } from "@/modules/intake/schema";
import { partSchema, partsTotalGrosze } from "@/modules/intake/parts";

const base = { type: "laptop", data_policy: "preserve" };
const part = {
  category: "cpu",
  name: "Ryzen 7",
  quantity: "1",
  serial_number: "",
  supplied_by: "shop",
  unit_price: "",
};

describe("deviceSchema", () => {
  it("D14: każdy typ ma własną checklistę i akcesoria", () => {
    expect(DAMAGE.laptop.map((item) => item.label)).toContain("uszkodzone zawiasy");
    expect(DAMAGE.desktop.map((item) => item.label)).toContain("pęknięta szyba");
    expect(DAMAGE.gpu.map((item) => item.label)).toContain("wygięty śledź");
    expect(DAMAGE.smartphone.map((item) => item.label)).toContain("pęknięty tył");
    expect(ACCESSORIES.gpu.map((item) => item.label)).toEqual(["pudełko", "adapter zasilania"]);
  });

  it("D1: bez polityki danych nie przechodzi", () => {
    expect(deviceSchema.safeParse({ type: "gpu" }).success).toBe(false);
  });

  it("pola spoza typu są zerowane", () => {
    const row = deviceSchema.parse({
      type: "gpu",
      data_policy: "not_applicable",
      producer: " MSI ",
      cpu: "i7",
      operating_system: "Windows",
      has_access_lock: "yes",
    });
    expect(row).toMatchObject({
      producer: "MSI",
      cpu: null,
      operating_system: null,
      has_access_lock: null,
    });
  });

  it("D15: komputer stacjonarny przyjmuje producenta, model i numer seryjny", () => {
    const row = deviceSchema.parse({
      type: "desktop",
      data_policy: "preserve",
      producer: "Dell",
      model: "XPS",
      serial_number: "S1",
      cpu: "i7",
    });
    expect(row).toMatchObject({ producer: "Dell", model: "XPS", serial_number: "S1", cpu: "i7" });
  });

  it("odpowiedzi tak, nie i brak odpowiedzi", () => {
    expect(deviceSchema.parse({ ...base, powers_on: "yes" }).powers_on).toBe(true);
    expect(deviceSchema.parse({ ...base, powers_on: "no" }).powers_on).toBe(false);
    expect(deviceSchema.parse({ ...base, powers_on: "" }).powers_on).toBeNull();
  });

  it("bez blokady nie ma informacji o przekazaniu danych dostępowych", () => {
    const row = deviceSchema.parse({ ...base, has_access_lock: "no", access_data_provided: "yes" });
    expect(row.access_data_provided).toBeNull();
  });

  it("odrzuca uszkodzenie spoza listy typu", () => {
    expect(deviceSchema.safeParse({ ...base, damage: ["bent_bracket"] }).success).toBe(false);
    expect(deviceSchema.parse({ ...base, damage: ["liquid"] }).damage).toEqual(["liquid"]);
  });
});

describe("części", () => {
  it.each([
    ["1 234,50", 1234.5],
    ["1234.5", 1234.5],
    ["0", 0],
    ["", null],
  ])("cena „%s”", (input, price) => {
    expect(partSchema.parse({ ...part, unit_price: input }).unit_price).toBe(price);
  });

  it.each(["12,345", "-1", "abc", "100000000"])("odrzuca cenę „%s”", (input) => {
    expect(partSchema.safeParse({ ...part, unit_price: input }).success).toBe(false);
  });

  it.each(["0", "1000", "1,5", ""])("odrzuca ilość „%s”", (quantity) => {
    expect(partSchema.safeParse({ ...part, quantity }).success).toBe(false);
  });

  it("sumuje w groszach i pomija brak ceny", () => {
    const parts = [
      partSchema.parse({ ...part, unit_price: "0,10", quantity: "3" }),
      partSchema.parse({ ...part, unit_price: "0,20" }),
      partSchema.parse(part),
    ];
    expect(partsTotalGrosze(parts)).toBe(50);
  });
});

describe("intakeSchema", () => {
  const desktop = { type: "desktop", data_policy: "not_applicable" };
  const build = { code: "pc_build", description: "komputer do gier" };

  it("przyjmuje wiele usług z opisami i listę części", () => {
    const result = intakeSchema.parse({
      device: desktop,
      services: [build, { code: "upgrade", description: "RAM" }],
      parts: [part],
    });
    expect(result.services).toHaveLength(2);
    expect(result.parts).toHaveLength(1);
  });

  it.each([
    ["brak usług", { device: desktop, services: [], parts: [] }],
    [
      "usługa bez opisu",
      { device: desktop, services: [{ code: "repair", description: " " }], parts: [] },
    ],
    ["ta sama usługa dwa razy", { device: desktop, services: [build, build], parts: [] }],
    ["składanie dla laptopa", { device: base, services: [build], parts: [] }],
    [
      "części bez składania",
      { device: desktop, services: [{ code: "repair", description: "x" }], parts: [part] },
    ],
  ])("odrzuca: %s", (_name, input) => {
    expect(intakeSchema.safeParse(input).success).toBe(false);
  });
});

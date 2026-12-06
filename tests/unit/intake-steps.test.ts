import { describe, expect, it } from "vitest";
import { errorFields, errorStep, MORE_FIELDS, STEPS } from "@/modules/intake/steps";

describe("kroki przyjęcia", () => {
  it("mają cztery nazwy", () => {
    expect(STEPS).toEqual(["Klient", "Urządzenie", "Usterka i usługi", "Podsumowanie"]);
  });

  it.each([
    [{ customer: true, intake: [["services"]], details: true }, 1],
    [{ customer: false, intake: [["services"], ["device", "type"]], details: false }, 2],
    [{ customer: false, intake: [["parts", 0, "name"]], details: false }, 3],
    [{ customer: false, intake: [], details: true }, 3],
  ])("prowadzą do kroku z pierwszym błędem: %j → %i", (input, step) => {
    expect(errorStep(input)).toBe(step);
  });

  it("nazywają pola z błędem, także te pod „Więcej”", () => {
    expect(errorFields([["device", "visual_condition"], ["services"], ["device", "type"]])).toEqual(
      ["visual_condition", "services", "type"],
    );
    expect(MORE_FIELDS).toContain("visual_condition");
  });
});

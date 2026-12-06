export const STEPS = ["Klient", "Urządzenie", "Usterka i usługi", "Podsumowanie"] as const;
export type Step = 1 | 2 | 3 | 4;

type Path = readonly PropertyKey[];

/** Krok z pierwszym błędem; `customer` i `details` mówią, czy ta część ma błędy. */
export function errorStep(input: {
  customer: boolean;
  intake: readonly Path[];
  details: boolean;
}): 1 | 2 | 3 {
  if (input.customer) return 1;
  return input.intake.some((path) => path[0] === "device") ? 2 : 3;
}

/** Nazwy pól formularza z błędami: `["device","notes"]` → `notes`. */
export const errorFields = (intake: readonly Path[]) => [
  ...new Set(intake.map((path) => String(path[0] === "device" ? path[1] : path[0]))),
];

/** Rzadziej wypełniane pola urządzenia, schowane pod „Więcej”. */
export const MORE_FIELDS = [
  "powers_on",
  "has_access_lock",
  "access_data_provided",
  "visual_condition",
  "notes",
] as const;

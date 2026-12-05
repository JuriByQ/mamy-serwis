import { z } from "zod";
import { optionalText } from "@/lib/optional-text";
import { ACCESSORIES, DAMAGE, FIELDS, LOCKABLE, TEXT_FIELDS, type TextField } from "./options";

const answer = z
  .enum(["", "yes", "no"])
  .default("")
  .transform((value) => (value === "" ? null : value === "yes"));

const codes = z
  .array(z.string())
  .default([])
  .transform((values) => [...new Set(values)]);

const texts = Object.fromEntries(TEXT_FIELDS.map((name) => [name, optionalText(200)])) as Record<
  TextField,
  ReturnType<typeof optionalText>
>;

/** Wynik ma nazwy kolumn tabeli `devices`; pola spoza typu są puste. */
export const deviceSchema = z
  .object({
    type: z.enum(["laptop", "desktop", "gpu", "smartphone"], { error: "Wybierz typ urządzenia." }),
    data_policy: z.enum(["preserve", "erase_allowed", "not_applicable"], {
      error: "Wybierz, co z danymi.",
    }),
    ...texts,
    visual_condition: optionalText(1000),
    notes: optionalText(2000),
    damage: codes,
    damage_other: optionalText(500),
    accessories: codes,
    accessories_other: optionalText(500),
    powers_on: answer,
    has_access_lock: answer,
    access_data_provided: answer,
  })
  .superRefine((device, context) => {
    for (const [field, options] of [
      ["damage", DAMAGE],
      ["accessories", ACCESSORIES],
    ] as const) {
      const allowed = options[device.type].map((option) => option.code);
      if (device[field].some((code) => !allowed.includes(code))) {
        context.addIssue({ code: "custom", path: [field], message: "Pozycja spoza listy." });
      }
    }
  })
  .transform((device) => {
    const row = { ...device };
    for (const name of TEXT_FIELDS) {
      if (!FIELDS[device.type].includes(name)) row[name] = null;
    }
    if (!LOCKABLE.includes(device.type)) row.has_access_lock = null;
    if (!LOCKABLE.includes(device.type) || row.has_access_lock === false) {
      row.access_data_provided = null;
    }
    return row;
  });

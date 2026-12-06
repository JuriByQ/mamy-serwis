import { z } from "zod";

/** Przycięty tekst; puste pole to `null`. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksymalnie ${max} znaków.`)
    .default("")
    .transform((value) => value || null);

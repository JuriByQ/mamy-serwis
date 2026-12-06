"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";

export type LimitResult = { error?: string; saved?: boolean };

const schema = z.object({
  priority: z.enum(["normal", "high", "urgent"]),
  // Puste pole czyści limit.
  hours: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.coerce
      .number("Podaj liczbę godzin.")
      .int("Limit w pełnych godzinach.")
      .min(1, "Limit: od 1 do 8760 godzin.")
      .max(8760, "Limit: od 1 do 8760 godzin.")
      .nullable(),
  ),
});

/** Tylko admin. Limit w godzinach kalendarzowych (D28); puste pole usuwa limit. */
export async function setSlaLimit(
  _previous: LimitResult,
  formData: FormData,
): Promise<LimitResult> {
  await requireAdmin();
  const parsed = schema.safeParse({
    priority: formData.get("priority"),
    hours: formData.get("hours") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_sla_limit", {
    p_priority: parsed.data.priority,
    p_hours: parsed.data.hours,
  });
  if (error) {
    logError("set_sla_limit", error);
    return { error: "Nie udało się zapisać. Spróbuj ponownie." };
  }
  revalidatePath("/ustawienia");
  revalidatePath("/zlecenia", "layout");
  return { saved: true };
}

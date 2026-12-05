"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { TEXTS } from "./results";
import { diagnosticSchema } from "./schema";

export type FormResult = { error?: string; saved?: boolean };

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";

export async function addReport(
  orderId: string,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireAdmin();
  if (!z.guid().safeParse(orderId).success) return { error: FAILED };
  const parsed = diagnosticSchema.safeParse({
    employee_id: formData.get("employee_id"),
    result: formData.get("result"),
    ...Object.fromEntries(TEXTS.map(([name]) => [name, String(formData.get(name) ?? "")])),
    corrects_id: formData.get("corrects_id") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((issue) => issue.message).join(" ") };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_diagnostic", {
    p_order_id: orderId,
    p_payload: parsed.data,
  });
  if (error) {
    logError("record_diagnostic", error);
    const messages: Record<string, string> = {
      SD002: "Zlecenie zmieniło się w międzyczasie. Odśwież stronę.",
      P0001: "Wybrany pracownik jest już nieaktywny. Odśwież stronę.",
    };
    return { error: messages[error.code] ?? FAILED };
  }
  revalidatePath(`/zlecenia/${orderId}`);
  revalidatePath("/diagnostyka");
  return { saved: true };
}

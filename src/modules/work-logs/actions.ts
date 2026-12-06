"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { workLogSchema } from "./schema";

export type FormResult = { error?: string; saved?: boolean };

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";

export async function addWorkLog(
  orderId: string,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireStaff();
  if (!z.guid().safeParse(orderId).success) return { error: FAILED };
  const parsed = workLogSchema.safeParse({
    employee_id: formData.get("employee_id"),
    activity: formData.get("activity"),
    description: String(formData.get("description") ?? ""),
    minutes: String(formData.get("minutes") ?? ""),
    corrects_id: String(formData.get("corrects_id") ?? "") || undefined,
    time_reason: String(formData.get("time_reason") ?? ""),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((issue) => issue.message).join(" ") };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_work_log", {
    p_order_id: orderId,
    p_payload: parsed.data,
  });
  if (error) {
    logError("record_work_log", error);
    const messages: Record<string, string> = {
      SD002: "Zlecenie zmieniło się w międzyczasie. Odśwież stronę.",
      P0001: "Wybrany pracownik jest już nieaktywny. Odśwież stronę.",
    };
    if (error.code === "SD002" && error.message.includes("uzasadnienia")) {
      return { error: error.message };
    }
    return { error: messages[error.code] ?? FAILED };
  }
  revalidatePath(`/zlecenia/${orderId}`);
  revalidatePath("/zlecenia");
  return { saved: true };
}

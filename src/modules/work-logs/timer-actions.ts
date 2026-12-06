"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITIES, type Activity } from "./activities";
import type { FormResult } from "./actions";
import { workLogSchema } from "./schema";

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";
const guid = z.guid();
const activity = z.enum(Object.keys(ACTIVITIES) as [Activity, ...Activity[]]);

async function call(
  orderId: string,
  name: "start_timer" | "pause_timer" | "finish_timer" | "discard_timer",
  args: Record<string, unknown>,
): Promise<FormResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, args);
  // Odświeżamy także po błędzie: najczęściej ekran jest nieaktualny.
  revalidatePath(`/zlecenia/${orderId}`);
  revalidatePath("/zlecenia");
  if (!error) return { saved: true };
  logError(name, error);
  const messages: Record<string, string> = {
    SD002: "Pomiar zmienił się w międzyczasie. Odśwież stronę.",
    P0001: "Wybrany pracownik jest już nieaktywny. Odśwież stronę.",
  };
  // D30 i D31: komunikaty bazy wskazują zlecenie albo brak uzasadnienia i nie zawierają danych osobowych.
  if (
    error.code === "SD007" ||
    (error.code === "SD002" && error.message.includes("uzasadnienia"))
  ) {
    return { error: error.message };
  }
  return { error: messages[error.code] ?? FAILED };
}

export async function startTimer(
  orderId: string,
  step: string,
  employeeId: string,
): Promise<FormResult> {
  await requireStaff();
  if (!employeeId) return { error: "Wybierz technika." };
  const input = z
    .object({ orderId: guid, step: activity, employeeId: guid })
    .safeParse({ orderId, step, employeeId });
  if (!input.success) return { error: FAILED };
  return call(orderId, "start_timer", {
    p_order_id: input.data.orderId,
    p_activity: input.data.step,
    p_employee_id: input.data.employeeId,
  });
}

export async function pauseTimer(orderId: string, timerId: string): Promise<FormResult> {
  await requireStaff();
  if (!guid.safeParse(orderId).success || !guid.safeParse(timerId).success) {
    return { error: FAILED };
  }
  return call(orderId, "pause_timer", { p_timer_id: timerId });
}

export async function discardTimer(orderId: string, timerId: string): Promise<FormResult> {
  await requireStaff();
  if (!guid.safeParse(orderId).success || !guid.safeParse(timerId).success) {
    return { error: FAILED };
  }
  return call(orderId, "discard_timer", { p_timer_id: timerId });
}

export async function finishTimer(
  orderId: string,
  timerId: string,
  formData: FormData,
): Promise<FormResult> {
  await requireStaff();
  if (!guid.safeParse(orderId).success || !guid.safeParse(timerId).success) {
    return { error: FAILED };
  }
  const parsed = workLogSchema.omit({ activity: true, corrects_id: true }).safeParse({
    employee_id: formData.get("employee_id"),
    description: String(formData.get("description") ?? ""),
    minutes: String(formData.get("minutes") ?? ""),
    time_reason: String(formData.get("time_reason") ?? ""),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((issue) => issue.message).join(" ") };
  }
  return call(orderId, "finish_timer", { p_timer_id: timerId, p_payload: parsed.data });
}

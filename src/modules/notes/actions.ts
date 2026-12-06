"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITIES, type Activity } from "@/modules/work-logs/activities";
import type { FormResult } from "@/modules/work-logs/actions";
import { NOTE_MAX } from "./points";

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";
const guid = z.guid();
const activity = z.enum(Object.keys(ACTIVITIES) as [Activity, ...Activity[]]);
const body = z
  .string()
  .trim()
  .min(1, "Wpisz treść punktu.")
  .max(NOTE_MAX, `Maksymalnie ${NOTE_MAX} znaków.`);

export async function addNotePoint(
  orderId: string,
  step: string,
  text: string,
  key: string,
): Promise<FormResult> {
  await requireStaff();
  const input = z
    .object({ orderId: guid, step: activity, text: body, key: guid })
    .safeParse({ orderId, step, text, key });
  if (!input.success) return { error: input.error.issues[0]?.message ?? FAILED };

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_note_point", {
    p_order_id: input.data.orderId,
    p_activity: input.data.step,
    p_body: input.data.text,
    p_key: input.data.key,
  });
  // Odświeżamy także po błędzie: najczęściej ekran jest nieaktualny.
  revalidatePath(`/zlecenia/${orderId}`);
  if (!error) return { saved: true };
  logError("add_note_point", error);
  if (error.code === "SD002") return { error: error.message };
  return { error: FAILED };
}

export async function withdrawNotePoint(orderId: string, pointId: string): Promise<FormResult> {
  await requireStaff();
  if (!guid.safeParse(orderId).success || !guid.safeParse(pointId).success) {
    return { error: FAILED };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_note_point", { p_point_id: pointId });
  revalidatePath(`/zlecenia/${orderId}`);
  if (!error) return { saved: true };
  logError("withdraw_note_point", error);
  if (error.code === "SD002") return { error: error.message };
  return { error: FAILED };
}

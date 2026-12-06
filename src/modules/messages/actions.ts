"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import type { FormResult } from "@/modules/work-logs/actions";
import { MESSAGE_MAX } from "./messages";

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";
const guid = z.guid();
const body = z
  .string()
  .trim()
  .min(1, "Wpisz treść komunikatu.")
  .max(MESSAGE_MAX, `Maksymalnie ${MESSAGE_MAX} znaków.`);

async function call(
  orderId: string,
  name: "add_customer_message" | "publish_customer_message" | "withdraw_customer_message",
  args: Record<string, unknown>,
): Promise<FormResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, args);
  // Odświeżamy także po błędzie: najczęściej ekran jest nieaktualny.
  revalidatePath(`/zlecenia/${orderId}`);
  if (!error) return { saved: true };
  logError(name, error);
  if (error.code === "SD002") return { error: error.message };
  return { error: FAILED };
}

/** Zapis szkicu; `correctsId` to poprawiana wersja. Klucz czyni ponowienie bezpiecznym. */
export async function addCustomerMessage(
  orderId: string,
  text: string,
  correctsId: string | null,
  key: string,
): Promise<FormResult> {
  await requireStaff();
  const input = z
    .object({ orderId: guid, text: body, correctsId: guid.nullable(), key: guid })
    .safeParse({ orderId, text, correctsId, key });
  if (!input.success) return { error: input.error.issues[0]?.message ?? FAILED };
  return call(orderId, "add_customer_message", {
    p_order_id: input.data.orderId,
    p_body: input.data.text,
    p_corrects_id: input.data.correctsId,
    p_key: input.data.key,
  });
}

export async function publishCustomerMessage(
  orderId: string,
  messageId: string,
): Promise<FormResult> {
  await requireStaff();
  if (!guid.safeParse(orderId).success || !guid.safeParse(messageId).success) {
    return { error: FAILED };
  }
  return call(orderId, "publish_customer_message", { p_id: messageId });
}

export async function withdrawCustomerMessage(
  orderId: string,
  messageId: string,
): Promise<FormResult> {
  await requireStaff();
  if (!guid.safeParse(orderId).success || !guid.safeParse(messageId).success) {
    return { error: FAILED };
  }
  return call(orderId, "withdraw_customer_message", { p_id: messageId });
}

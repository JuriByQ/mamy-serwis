"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { deviceSchema } from "./schema";

export type DeviceResult = { error?: string; saved?: boolean };

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";

/** Poprawia dane urządzenia zlecenia; typ urządzenia zostaje taki, jak przy przyjęciu. */
export async function updateDevice(
  orderId: string,
  _previous: DeviceResult,
  formData: FormData,
): Promise<DeviceResult> {
  await requireStaff();
  const id = z.guid().safeParse(orderId);
  if (!id.success) return { error: FAILED };

  const supabase = await createClient();
  const current = await supabase
    .from("devices")
    .select("type")
    .eq("order_id", id.data)
    .maybeSingle();
  if (current.error || !current.data) return { error: FAILED };

  const parsed = deviceSchema.safeParse({
    ...Object.fromEntries([...formData].filter(([, value]) => typeof value === "string")),
    type: current.data.type,
    damage: formData.getAll("damage").map(String),
    accessories: formData.getAll("accessories").map(String),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };

  const device = { ...parsed.data, type: undefined };
  const { error } = await supabase.rpc("update_device", {
    p_order_id: id.data,
    p_device: device,
  });
  if (error) {
    logError("update_device", error);
    return {
      error: error.code === "SD006" ? "To zlecenie jest usunięte. Odśwież stronę." : FAILED,
    };
  }
  revalidatePath(`/zlecenia/${id.data}`);
  revalidatePath("/zlecenia");
  return { saved: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";

export async function setServiceActive(id: string, active: boolean): Promise<{ error?: string }> {
  await requireAdmin();
  const parsed = z.object({ id: z.guid(), active: z.boolean() }).safeParse({ id, active });
  const failed = { error: "Nie udało się zapisać. Spróbuj ponownie." };
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase
    .from("service_catalog")
    .update({ is_active: parsed.data.active })
    .eq("id", parsed.data.id)
    .select("id")
    .single();
  if (error) {
    logError("services.set_active", error);
    return failed;
  }
  revalidatePath("/ustawienia");
  revalidatePath("/zlecenia/nowe");
  return {};
}

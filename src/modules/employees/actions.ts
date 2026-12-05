"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";

export type EmployeeState = { error?: string; name: string };

const nameSchema = z
  .string()
  .trim()
  .min(1, "Podaj nazwę pracownika.")
  .max(60, "Maksymalnie 60 znaków.");
const SAVE_FAILED = "Nie udało się zapisać. Spróbuj ponownie.";
const message = (code: string) =>
  code === "23505" ? "Pracownik o tej nazwie już istnieje." : SAVE_FAILED;

export async function addEmployee(
  _previous: EmployeeState,
  formData: FormData,
): Promise<EmployeeState> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "");
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { name, error: parsed.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.from("employees").insert({ name: parsed.data });
  if (error) {
    logError("employees.add", error);
    return { name, error: message(error.code) };
  }
  revalidatePath("/ustawienia");
  return { name: "" };
}

export async function updateEmployee(
  id: string,
  _previous: EmployeeState,
  formData: FormData,
): Promise<EmployeeState> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "");
  const active = formData.get("set_active");
  const parsed = z
    .object({
      id: z.guid(),
      change: z.union([z.object({ is_active: z.boolean() }), z.object({ name: nameSchema })]),
    })
    .safeParse({
      id,
      change: active === null ? { name } : { is_active: active === "true" },
    });
  if (!parsed.success) {
    return { name, error: nameSchema.safeParse(name).error?.issues[0]?.message ?? SAVE_FAILED };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .update(parsed.data.change)
    .eq("id", parsed.data.id)
    .select("name")
    .single();
  if (error) {
    logError("employees.update", error);
    return { name, error: message(error.code) };
  }
  revalidatePath("/ustawienia");
  return { name: data.name };
}

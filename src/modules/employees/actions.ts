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

export type AccountState = { error?: string; done?: string };

/** Zatwierdza konto i wiąże je z profilem; konto bez roli dostaje rolę pracownika. */
export async function assignEmployeeAccount(
  id: string,
  _previous: AccountState,
  formData: FormData,
): Promise<AccountState> {
  await requireAdmin();
  const parsed = z
    .object({ id: z.guid(), user: z.guid("Wybierz konto z listy.") })
    .safeParse({ id, user: String(formData.get("user") ?? "") });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_employee_account", {
    p_employee_id: parsed.data.id,
    p_user_id: parsed.data.user,
  });
  if (error) {
    logError("employees.assign", error);
    if (error.code === "23505")
      return { error: "To konto jest już powiązane z innym pracownikiem." };
    if (error.code === "SD002") return { error: error.message };
    return { error: SAVE_FAILED };
  }
  revalidatePath("/ustawienia");
  return { done: "Konto powiązane. Zmiana roli działa od następnego logowania." };
}

export async function unlinkEmployeeAccount(id: string): Promise<AccountState> {
  await requireAdmin();
  const parsed = z.guid().safeParse(id);
  if (!parsed.success) return { error: SAVE_FAILED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("link_employee_account", {
    p_employee_id: parsed.data,
    p_email: null,
  });
  if (error) {
    logError("employees.unlink", error);
    return { error: SAVE_FAILED };
  }
  revalidatePath("/ustawienia");
  return { done: "Konto odłączone." };
}

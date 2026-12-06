import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";

export type Employee = { id: string; name: string; is_active: boolean; has_account: boolean };

export async function listEmployees(): Promise<Employee[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("id, name, is_active, user_id")
    .order("is_active", { ascending: false })
    .order("created_at")
    .order("name");
  if (error) throw new Error("Nie udało się odczytać pracowników.");
  return data.map(({ user_id, ...employee }) => ({ ...employee, has_account: user_id !== null }));
}

/** Profil pracownika powiązany z zalogowanym kontem; `null`, gdy konto go nie ma. */
export async function currentEmployeeId(): Promise<string | null> {
  const { user } = await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error("Nie udało się odczytać profilu pracownika.");
  return data?.id ?? null;
}

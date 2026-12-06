import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";

export type Employee = { id: string; name: string; is_active: boolean };

export async function listEmployees(): Promise<Employee[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employees")
    .select("id, name, is_active")
    .order("is_active", { ascending: false })
    .order("created_at")
    .order("name");
  if (error) throw new Error("Nie udało się odczytać pracowników.");
  return data;
}

/**
 * Pracownicy z powiązanym kontem (tylko Ustawienia). Osobne zapytanie: lista pracowników nie może
 * zależeć od kolumny `user_id`, dopóki migracja E1b nie jest zastosowana wszędzie.
 */
export async function listLinkedEmployeeIds(): Promise<Set<string>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.from("employees").select("id").not("user_id", "is", null);
  return new Set(error ? [] : data.map((row) => row.id));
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

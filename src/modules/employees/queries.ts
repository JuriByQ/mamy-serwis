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

export type Account = {
  user_id: string;
  email: string;
  role: string | null;
  confirmed: boolean;
  employee_id: string | null;
};

/**
 * Konta do wyboru w Ustawieniach (tylko admin). `null`, gdy funkcja nie jest jeszcze w bazie:
 * lista pracowników nie może zależeć od migracji kont.
 */
export async function listAccounts(): Promise<Account[] | null> {
  const { isAdmin } = await requireStaff();
  if (!isAdmin) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_accounts");
  if (error) return null;
  return (data as (Omit<Account, "email"> & { email: string | null })[]).map((row) => ({
    ...row,
    email: row.email ?? "",
  }));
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

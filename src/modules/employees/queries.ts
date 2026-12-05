import { requireAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";

export type Employee = { id: string; name: string; is_active: boolean };

export async function listEmployees(): Promise<Employee[]> {
  await requireAdmin();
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

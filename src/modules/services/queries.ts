import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";

export type Service = { id: string; code: string; name: string; is_active: boolean };

// Kolejność na ekranach; nowe kody lądują na końcu.
const ORDER = ["repair", "upgrade", "pc_build", "data_recovery"];
const rank = (code: string) => (ORDER.indexOf(code) + ORDER.length) % (ORDER.length + 1);

export async function listServices(): Promise<Service[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_catalog")
    .select("id, code, name, is_active")
    .order("name");
  if (error) throw new Error("Nie udało się odczytać usług.");
  return data.sort((a, b) => rank(a.code) - rank(b.code));
}

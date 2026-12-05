import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { nameFilter, parseSearch } from "./search";

export const LIST_LIMIT = 50;

export type Customer = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
};

const COLUMNS = "id, first_name, last_name, phone, email, notes";

export async function listCustomers(query: string): Promise<Customer[]> {
  await requireAdmin();
  const supabase = await createClient();
  const search = parseSearch(query);
  let request = supabase.from("customers").select(COLUMNS).limit(LIST_LIMIT);
  if (search.kind === "phone") request = request.like("phone_normalized", `%${search.digits}%`);
  if (search.kind === "name") request = request.or(nameFilter(search.pattern));
  const { data, error } =
    search.kind === "all"
      ? await request.order("created_at", { ascending: false })
      : await request.order("last_name").order("first_name");
  if (error) throw new Error("Nie udało się odczytać klientów.");
  return data;
}

export async function getCustomer(id: string): Promise<Customer | null> {
  await requireAdmin();
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Nie udało się odczytać klienta.");
  return data;
}

export async function findCustomersByPhone(phoneNormalized: string): Promise<Customer[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select(COLUMNS)
    .eq("phone_normalized", phoneNormalized)
    .order("last_name")
    .limit(20);
  if (error) throw new Error("Nie udało się odczytać klientów.");
  return data;
}

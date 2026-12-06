import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import { customerChanges, type AuditEntry } from "./changes";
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
  await requireStaff();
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
  await requireStaff();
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
  await requireStaff();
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

/** Liczba wszystkich zleceń każdego z klientów. */
export async function countOrdersByCustomer(ids: string[]): Promise<Record<string, number>> {
  await requireStaff();
  const supabase = await createClient();
  const entries = await Promise.all(
    ids
      .filter((id) => z.guid().safeParse(id).success)
      .map(async (id) => {
        const { count, error } = await supabase
          .from("service_orders")
          .select("id", { count: "exact", head: true })
          .eq("customer_id", id)
          .is("deleted_at", null);
        if (error) throw new Error("Nie udało się policzyć zleceń klienta.");
        return [id, count ?? 0] as const;
      }),
  );
  return Object.fromEntries(entries);
}

export const CHANGE_LIMIT = 50;

/** Od najnowszej. Pełny audyt czyta tylko admin (D33); pracownik dostaje `null`, nie pustą listę. */
export async function listCustomerChanges(id: string) {
  const { isAdmin } = await requireStaff();
  if (!isAdmin) return null;
  if (!z.guid().safeParse(id).success) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, action, created_at, details")
    .eq("entity_type", "customers")
    .eq("entity_id", id)
    .order("id", { ascending: false })
    .limit(CHANGE_LIMIT);
  if (error) throw new Error("Nie udało się odczytać historii klienta.");
  return customerChanges(data as AuditEntry[]);
}

/** Czy karta jest zanonimizowana (D17). Odporne na brak kolumny w bazie bez tej migracji. */
export async function isCustomerAnonymized(id: string): Promise<boolean> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("anonymized_at")
    .eq("id", id)
    .maybeSingle();
  return !error && data?.anonymized_at != null;
}

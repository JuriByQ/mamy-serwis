import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import { publicSnapshot, type DocumentType, type Snapshot } from "./describe";

export const DOCUMENT_LIMIT = 100;

export type DocumentRow = {
  id: string;
  type: DocumentType;
  version: number;
  created_at: string;
  service_orders: { id: string; order_number: string };
};

export type StoredDocument = DocumentRow & { snapshot: Snapshot };

// `!inner`: dokument usuniętego zlecenia znika z list, a pracownik, który go nie widzi, nie dostaje `null`.
const COLUMNS = "id, type, version, created_at, service_orders!inner(id, order_number)";

export async function listDocuments(): Promise<DocumentRow[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select(COLUMNS)
    .is("service_orders.deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(DOCUMENT_LIMIT);
  if (error) throw new Error("Nie udało się odczytać dokumentów.");
  return data as unknown as DocumentRow[];
}

export async function getDocument(id: string): Promise<StoredDocument | null> {
  await requireStaff();
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select(`${COLUMNS}, snapshot`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Nie udało się odczytać dokumentu.");
  if (!data) return null;
  const stored = data as unknown as StoredDocument;
  // Tylko pola publiczne: starsze dokumenty mogą w kopii mieć uwagi wewnętrzne.
  return { ...stored, snapshot: publicSnapshot(stored.snapshot) };
}

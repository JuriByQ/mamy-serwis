import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { DocumentType, Snapshot } from "./describe";

export const DOCUMENT_LIMIT = 100;

export type DocumentRow = {
  id: string;
  type: DocumentType;
  version: number;
  created_at: string;
  service_orders: { id: string; order_number: string };
};

export type StoredDocument = DocumentRow & { snapshot: Snapshot };

const COLUMNS = "id, type, version, created_at, service_orders(id, order_number)";

export async function listDocuments(): Promise<DocumentRow[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(DOCUMENT_LIMIT);
  if (error) throw new Error("Nie udało się odczytać dokumentów.");
  return data as unknown as DocumentRow[];
}

export async function getDocument(id: string): Promise<StoredDocument | null> {
  await requireAdmin();
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select(`${COLUMNS}, snapshot`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Nie udało się odczytać dokumentu.");
  return data as unknown as StoredDocument | null;
}

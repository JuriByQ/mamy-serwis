import { requireAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { Report } from "./results";

export const REPORT_LIMIT = 100;

export type ReportRow = Report & { service_orders: { id: string; order_number: string } };

export async function listReports(): Promise<ReportRow[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("diagnostics")
    .select(
      `id, result, symptoms, tests_performed, findings, recommendations, corrects_id, created_at,
       employees(name), service_orders(id, order_number)`,
    )
    .order("created_at", { ascending: false })
    .limit(REPORT_LIMIT);
  if (error) throw new Error("Nie udało się odczytać raportów.");
  return data as unknown as ReportRow[];
}

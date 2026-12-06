import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import type { Report } from "./results";

export const REPORT_LIMIT = 100;

export type ReportRow = Report & { service_orders: { id: string; order_number: string } };

export async function listReports(): Promise<ReportRow[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("diagnostics")
    .select(
      `id, result, symptoms, tests_performed, findings, recommendations, corrects_id, created_at,
       employees(name), service_orders!inner(id, order_number)`,
    )
    .is("service_orders.deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(REPORT_LIMIT);
  if (error) throw new Error("Nie udało się odczytać raportów.");
  return data as unknown as ReportRow[];
}

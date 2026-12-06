import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import type { WorkLog } from "./activities";
import type { SessionRow } from "./sessions";

export const WORK_LOG_LIMIT = 100;

export type WorkLogRow = WorkLog & { service_orders: { id: string; order_number: string } };

export async function listWorkLogs(): Promise<WorkLogRow[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_logs")
    .select(
      `id, activity, description, minutes, corrects_id, created_at,
       employees(name), service_orders!inner(id, order_number)`,
    )
    .is("service_orders.deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(WORK_LOG_LIMIT);
  if (error) throw new Error("Nie udało się odczytać dziennika pracy.");
  return data as unknown as WorkLogRow[];
}

/** Sesje pracy zlecenia z odcinkami. Odporne na brak migracji E6: wtedy pusta lista. */
export async function listWorkSessions(orderId: string): Promise<SessionRow[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_timers")
    .select(
      `id, activity, elapsed_seconds, running_since, closed_at, work_log_id, employees(name),
       work_timer_segments(id, started_at, ended_at, source)`,
    )
    .eq("order_id", orderId)
    .order("created_at");
  return error ? [] : (data as unknown as SessionRow[]);
}

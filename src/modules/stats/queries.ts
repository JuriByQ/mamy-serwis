import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import { periodRange, type OrderStats, type Period, type TechnicianStats } from "./stats";

/** Odporne na brak migracji E8: ekran pokazuje wtedy, że statystyki jeszcze nie działają. */
export async function getStats(
  period: Period,
): Promise<{ orders: OrderStats[]; technicians: TechnicianStats[] } | null> {
  await requireStaff();
  const supabase = await createClient();
  const { from, to } = periodRange(period);
  const [orders, technicians] = await Promise.all([
    supabase.rpc("stats_orders", { p_from: from, p_to: to }),
    supabase.rpc("stats_technicians", { p_from: from, p_to: to }),
  ]);
  if (orders.error || technicians.error) return null;
  return {
    orders: (orders.data ?? []) as OrderStats[],
    technicians: (technicians.data ?? []) as TechnicianStats[],
  };
}

import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import type { OrderTimes, SlaLimit } from "./sla";

/** Odporne na brak migracji E5: zlecenie otwiera się bez czasów SLA. */
export async function getOrderTimes(orderId: string): Promise<OrderTimes | null> {
  await requireStaff();
  if (!z.guid().safeParse(orderId).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("order_times")
    .select("*")
    .eq("order_id", orderId)
    .maybeSingle();
  return error ? null : (data as OrderTimes | null);
}

const ORDER = ["normal", "high", "urgent"];

export async function listSlaLimits(): Promise<SlaLimit[] | null> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.from("sla_limits").select("priority, limit_hours");
  if (error) return null;
  return (data as SlaLimit[]).sort((a, b) => ORDER.indexOf(a.priority) - ORDER.indexOf(b.priority));
}

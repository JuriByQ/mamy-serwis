import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import type { DeviceType } from "@/modules/devices/options";
import type { Filters } from "./filters";
import { searchArgs } from "./search";
import { CLOSED, NEVER_OVERDUE, todayInWarsaw, type OrderStatus, type Priority } from "./status";
import { attentionFilter, inProgressFilter } from "./views";

export type OrderRow = {
  id: string;
  order_number: string;
  status: OrderStatus;
  priority: Priority;
  due_date: string | null;
  assigned_technician: string | null;
  technician_name: string | null;
  customer_name: string;
  phone: string | null;
  device_type: DeviceType;
  device_name: string;
};

export const LIST_LIMIT = 100;

const inList = (values: readonly string[]) => `(${values.join(",")})`;

async function connect() {
  await requireStaff();
  return createClient();
}

// Synchronicznie: funkcja `async` zwracająca zapytanie od razu by je wykonała.
function build(
  supabase: Awaited<ReturnType<typeof createClient>>,
  filters: Filters,
  options?: { count: "exact"; head: true },
) {
  let request = filters.q
    ? supabase.rpc("search_orders", searchArgs(filters.q), options).select("*")
    : supabase.from("order_list").select("*", options);

  const today = todayInWarsaw();
  if (filters.status) request = request.eq("status", filters.status);
  if (filters.priority) request = request.eq("priority", filters.priority);
  if (filters.technician === "brak") request = request.is("assigned_technician", null);
  else if (filters.technician) request = request.eq("assigned_technician", filters.technician);

  switch (filters.view) {
    case "dzis":
      request = request.eq("received_day", today);
      break;
    case "miesiac":
      request = request.gte("received_day", `${today.slice(0, 8)}01`);
      break;
    case "otwarte":
      request = request.not("status", "in", inList(CLOSED));
      break;
    case "nieprzypisane":
      request = request.is("assigned_technician", null).not("status", "in", inList(CLOSED));
      break;
    case "przeterminowane":
      request = request.lt("due_date", today).not("status", "in", inList(NEVER_OVERDUE));
      break;
    case "diagnostyka":
      request = request.in("status", ["waiting_diagnostics", "diagnostics"]);
      break;
    case "odbior":
      request = request.eq("status", "ready_for_pickup");
      break;
    case "reakcja":
      request = request.not("status", "in", inList(CLOSED)).or(attentionFilter(today));
      break;
    case "wtoku":
      request = request
        .not("status", "in", inList(CLOSED))
        .not("assigned_technician", "is", null)
        .neq("priority", "urgent")
        .or(inProgressFilter(today));
      break;
    case "zwrot":
      request = request.in("status", ["cancelled", "uneconomical"]).eq("released", false);
      break;
  }
  return request;
}

/** `queue`: kolejność pracy (priorytet, termin, najstarsze); inaczej od najnowszych. */
export async function listOrders(
  filters: Filters,
  { queue = false, limit = LIST_LIMIT } = {},
): Promise<OrderRow[]> {
  const request = build(await connect(), filters);
  const ordered = queue
    ? request
        .order("priority", { ascending: false })
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("received_at")
    : request.order("received_at", { ascending: false });
  const { data, error } = await ordered.limit(limit);
  if (error) throw new Error("Nie udało się odczytać zleceń.");
  return data as OrderRow[];
}

export async function countOrders(filters: Omit<Filters, "q">): Promise<number> {
  const options = { count: "exact", head: true } as const;
  const { count, error } = await build(await connect(), { ...filters, q: "" }, options);
  if (error) throw new Error("Nie udało się policzyć zleceń.");
  return count ?? 0;
}

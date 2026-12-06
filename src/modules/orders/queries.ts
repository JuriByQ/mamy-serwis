import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import type { DeviceRow } from "@/modules/devices/describe";
import type { Report } from "@/modules/diagnostics/results";
import type { PrintChoice } from "@/modules/documents/print";
import type { CustomerMessage } from "@/modules/messages/messages";
import type { NotePoint } from "@/modules/notes/points";
import type { SlaPause } from "@/modules/sla/sla";
import type { WorkLog } from "@/modules/work-logs/activities";
import { readTimer, type Timer, type TimerRow } from "@/modules/work-logs/timer";
import type { OrderStatus, Priority } from "./status";
import type { TimelineSource } from "./timeline";

export type Order = {
  id: string;
  order_number: string;
  status: OrderStatus;
  priority: Priority;
  due_date: string | null;
  received_at: string;
  fault_description: string;
  customers: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    email: string | null;
  };
  documents: {
    id: string;
    type: "intake" | "release";
    version: number;
    created_at: string;
    print: PrintChoice | null;
  }[];
  /** Od najnowszego. */
  work_logs: WorkLog[];
  /** Niezakończone pomiary czasu. */
  timers: Timer[];
  /** Punkty notatek, od najstarszego; puste, gdy baza nie ma jeszcze tabeli. */
  note_points: NotePoint[];
  /** Komunikaty dla klienta, od najstarszego; puste, gdy baza nie ma jeszcze tabeli. */
  customer_messages: CustomerMessage[];
  sla_pauses: SlaPause[];
  /** Usunięte zlecenie widzi tylko admin; `null`, gdy zlecenie nie jest usunięte. */
  deletion: { deleted_at: string; reason: string } | null;
  order_releases: TimelineSource["order_releases"];
  quality_checks: TimelineSource["quality_checks"];
  /** Od najnowszego. */
  diagnostics: Report[];
  assigned_technician: string | null;
  receiver: { name: string };
  technician: { name: string } | null;
  order_status_history: {
    id: number;
    from_status: OrderStatus | null;
    to_status: OrderStatus;
    reason: string | null;
    created_at: string;
  }[];
  order_assignments: {
    id: number;
    assigned_at: string;
    unassigned_at: string | null;
    employees: { name: string };
  }[];
  devices: DeviceRow;
  order_services: { description: string; service_catalog: { name: string } }[];
  order_parts: {
    position: number;
    category: string;
    name: string;
    quantity: number;
    serial_number: string | null;
    supplied_by: "shop" | "client";
    unit_price: number | null;
  }[];
};

const COLUMNS = `id, order_number, status, priority, due_date, received_at, fault_description,
  assigned_technician,
  order_status_history(id, from_status, to_status, reason, created_at),
  order_assignments(id, assigned_at, unassigned_at, employees(name)),
  customers(id, first_name, last_name, phone, email),
  documents(id, type, version, created_at, print:snapshot->print),
  work_logs(id, activity, description, minutes, corrects_id, created_at, employees(name)),
  work_timers(id, activity, employee_id, elapsed_seconds, running_since),
  order_releases(id, released_at, recipient_name, notes, employees(name)),
  quality_checks(id, passed, notes, created_at, employees(name)),
  diagnostics(id, result, symptoms, tests_performed, findings, recommendations, corrects_id,
    created_at, employees(name)),
  receiver:employees!service_orders_received_by_fkey(name),
  technician:employees!service_orders_assigned_technician_fkey(name),
  devices(*),
  order_services(description, service_catalog(name)),
  order_parts(position, category, name, quantity, serial_number, supplied_by, unit_price)`;

export async function getOrder(id: string): Promise<Order | null> {
  await requireStaff();
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_orders")
    .select(COLUMNS)
    .eq("id", id)
    .is("work_timers.closed_at", null)
    .order("position", { referencedTable: "order_parts" })
    .order("id", { referencedTable: "order_status_history" })
    .order("id", { referencedTable: "order_assignments" })
    .order("created_at", { referencedTable: "diagnostics", ascending: false })
    .order("created_at", { referencedTable: "work_logs", ascending: false })
    .order("type", { referencedTable: "documents" })
    .order("version", { referencedTable: "documents" })
    .maybeSingle();
  if (error) throw new Error("Nie udało się odczytać zlecenia.");
  if (!data) return null;
  const { work_timers, ...order } = data as unknown as Omit<
    Order,
    "timers" | "note_points" | "customer_messages" | "deletion" | "sla_pauses"
  > & {
    work_timers: TimerRow[];
  };
  // Osobne zapytanie: zlecenie otwiera się także wtedy, gdy tabeli notatek jeszcze nie ma.
  const notes = await supabase
    .from("order_note_points")
    .select("id, activity, body, created_at, withdrawn_at")
    .eq("order_id", id)
    .order("created_at")
    .order("id");
  const messages = await supabase
    .from("order_customer_messages")
    .select("id, body, corrects_id, created_at, published_at, withdrawn_at")
    .eq("order_id", id)
    .order("created_at")
    .order("id");
  const pauses = await supabase
    .from("order_sla_pauses")
    .select("id, pause_reason, paused_at, resumed_at")
    .eq("order_id", id)
    .order("id");
  // Stan usunięcia czyta osobne zapytanie: zlecenie otwiera się także przed migracją E4.
  const deleted = await supabase
    .from("service_orders")
    .select("deleted_at, deletion_reason")
    .eq("id", id)
    .maybeSingle();
  const deletion =
    !deleted.error && deleted.data?.deleted_at
      ? {
          deleted_at: deleted.data.deleted_at as string,
          reason: deleted.data.deletion_reason as string,
        }
      : null;
  return {
    ...order,
    deletion,
    timers: work_timers.map((row) => readTimer(row)),
    note_points: notes.error ? [] : (notes.data as NotePoint[]),
    customer_messages: messages.error ? [] : (messages.data as CustomerMessage[]),
    sla_pauses: pauses.error ? [] : (pauses.data as SlaPause[]),
  };
}

import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import type { DeviceRow } from "@/modules/devices/describe";
import type { OrderStatus, Priority } from "./status";

export type Order = {
  id: string;
  order_number: string;
  status: OrderStatus;
  priority: Priority;
  due_date: string | null;
  received_at: string;
  fault_description: string;
  customers: { id: string; first_name: string | null; last_name: string; phone: string };
  receiver: { name: string };
  technician: { name: string } | null;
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
  customers(id, first_name, last_name, phone),
  receiver:employees!service_orders_received_by_fkey(name),
  technician:employees!service_orders_assigned_technician_fkey(name),
  devices(*),
  order_services(description, service_catalog(name)),
  order_parts(position, category, name, quantity, serial_number, supplied_by, unit_price)`;

export async function getOrder(id: string): Promise<Order | null> {
  await requireAdmin();
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_orders")
    .select(COLUMNS)
    .eq("id", id)
    .order("position", { referencedTable: "order_parts" })
    .maybeSingle();
  if (error) throw new Error("Nie udało się odczytać zlecenia.");
  return data as unknown as Order | null;
}

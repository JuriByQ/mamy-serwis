"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { needsReason, offered, STATUS_LABELS, type OrderStatus } from "./status";

export type FormResult = { error?: string; saved?: boolean };

const status = z.enum(Object.keys(STATUS_LABELS) as [OrderStatus, ...OrderStatus[]]);
const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";

function refresh(id: string) {
  revalidatePath(`/zlecenia/${id}`);
  revalidatePath("/zlecenia");
  revalidatePath("/");
}

export async function changeStatus(
  orderId: string,
  expected: OrderStatus,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireStaff();
  const to = status.safeParse(formData.get("to"));
  if (!to.success) return { error: "Wybierz nowy status." };
  const input = z
    .object({ orderId: z.guid(), expected: status, reason: z.string().trim().max(1000) })
    .safeParse({ orderId, expected, reason: String(formData.get("reason") ?? "") });
  if (!input.success) return { error: FAILED };
  // Warunek raportu przed kontrolą jakości sprawdza baza.
  if (!offered(input.data.expected, true).includes(to.data)) {
    return { error: "Takie przejście nie jest dozwolone." };
  }
  if (needsReason(to.data) && !input.data.reason) {
    return { error: "Dodaj notatkę: bez niej nie można ustawić tego statusu." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("change_order_status", {
    p_order_id: input.data.orderId,
    p_expected_from: input.data.expected,
    p_to: to.data,
    p_reason: input.data.reason || null,
  });
  if (error) {
    logError("change_order_status", error);
    const messages: Record<string, string> = {
      SD002: "Takie przejście nie jest dozwolone.",
      SD003: "Status zmienił się w międzyczasie. Odśwież stronę.",
      SD005: "Najpierw zakończ albo odrzuć pomiar czasu w stoperze.",
      SD004:
        to.data === "quality_check"
          ? "Najpierw dodaj raport z wynikiem „Nie stwierdzono usterki”."
          : "Ten krok nie jest jeszcze dostępny.",
    };
    return { error: messages[error.code] ?? FAILED };
  }
  refresh(input.data.orderId);
  return { saved: true };
}

export async function setTechnician(
  orderId: string,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireStaff();
  const input = z
    .object({ orderId: z.guid(), technician: z.union([z.literal(""), z.guid()]) })
    .safeParse({ orderId, technician: formData.get("technician") });
  if (!input.success) return { error: FAILED };

  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_technician", {
    p_order_id: input.data.orderId,
    p_employee_id: input.data.technician || null,
  });
  if (error) {
    logError("assign_technician", error);
    const messages: Record<string, string> = {
      P0001: "Ten pracownik jest już nieaktywny.",
      SD002: "Zlecenie zmieniło się w międzyczasie. Odśwież stronę.",
    };
    return { error: messages[error.code] ?? FAILED };
  }
  refresh(input.data.orderId);
  return { saved: true };
}

const reasonSchema = z
  .string()
  .trim()
  .min(1, "Podaj powód usunięcia.")
  .max(500, "Powód: do 500 znaków.");

/** Usuwa zlecenie logicznie: tylko admin, z powodem; trwający pomiar czasu blokuje. */
export async function deleteOrder(
  orderId: string,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireAdmin();
  const input = z
    .object({ orderId: z.guid(), reason: reasonSchema })
    .safeParse({ orderId, reason: String(formData.get("reason") ?? "") });
  if (!input.success) return { error: input.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_order", {
    p_order_id: input.data.orderId,
    p_reason: input.data.reason,
  });
  if (error) {
    logError("delete_order", error);
    const messages: Record<string, string> = {
      SD005: "Najpierw zakończ albo odrzuć pomiar czasu w stoperze.",
      SD002: "Zlecenie jest już usunięte albo go nie ma. Odśwież stronę.",
    };
    return { error: messages[error.code] ?? FAILED };
  }
  refresh(input.data.orderId);
  revalidatePath("/zlecenia/usuniete");
  return { saved: true };
}

/** Przywraca usunięte zlecenie z tym samym numerem i historią: tylko admin. */
export async function restoreOrder(orderId: string): Promise<FormResult> {
  await requireAdmin();
  const id = z.guid().safeParse(orderId);
  if (!id.success) return { error: FAILED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_order", { p_order_id: id.data });
  if (error) {
    logError("restore_order", error);
    return { error: error.code === "SD002" ? "To zlecenie nie jest usunięte." : FAILED };
  }
  refresh(id.data);
  revalidatePath("/zlecenia/usuniete");
  return { saved: true };
}

const detailsSchema = z.object({
  orderId: z.guid(),
  priority: z.enum(["normal", "high", "urgent"], { error: "Wybierz priorytet." }),
  due_date: z.union([z.literal(""), z.iso.date("Podaj poprawną datę.")]),
});

/** Termin i priorytet otwartego zlecenia: pracownik i admin. */
export async function updateOrderDetails(
  orderId: string,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireStaff();
  const input = detailsSchema.safeParse({
    orderId,
    priority: formData.get("priority"),
    due_date: String(formData.get("due_date") ?? ""),
  });
  if (!input.success) return { error: input.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_order_details", {
    p_order_id: input.data.orderId,
    p_priority: input.data.priority,
    p_due_date: (input.data.due_date || null) as string,
  });
  if (error) {
    logError("update_order_details", error);
    return {
      error:
        error.code === "SD002" || error.code === "SD006"
          ? "Tego zlecenia nie można już zmienić. Odśwież stronę."
          : FAILED,
    };
  }
  refresh(input.data.orderId);
  return { saved: true };
}

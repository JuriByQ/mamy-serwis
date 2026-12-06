"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { printSchema, readPrint } from "./print";
import { QUALITY_ITEMS, qualitySchema, releaseSchema } from "./schema";

export type FormResult = { error?: string; saved?: boolean };

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";

async function call(
  orderId: string,
  name: "record_quality_check" | "release_order" | "issue_document",
  args: Record<string, unknown>,
): Promise<FormResult> {
  if (!z.guid().safeParse(orderId).success) return { error: FAILED };
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, { p_order_id: orderId, ...args });
  if (error) {
    logError(name, error);
    const messages: Record<string, string> = {
      SD002: "Zlecenie zmieniło się w międzyczasie. Odśwież stronę.",
      SD005: "Najpierw zakończ albo odrzuć pomiar czasu w stoperze.",
      P0001: "Wybrany pracownik jest już nieaktywny. Odśwież stronę.",
    };
    return { error: messages[error.code] ?? FAILED };
  }
  for (const path of [`/zlecenia/${orderId}`, "/zlecenia", "/"]) {
    revalidatePath(path);
  }
  return { saved: true };
}

export async function saveQualityCheck(
  orderId: string,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireStaff();
  const parsed = qualitySchema.safeParse({
    employee_id: formData.get("employee_id"),
    ...Object.fromEntries(QUALITY_ITEMS.map(([name]) => [name, formData.get(name) === "on"])),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  return call(orderId, "record_quality_check", { p_payload: parsed.data });
}

export async function releaseOrder(
  orderId: string,
  _previous: FormResult,
  formData: FormData,
): Promise<FormResult> {
  await requireStaff();
  // Zwrot (zlecenie anulowane lub nieopłacalne) wymaga powodu, który przeczyta klient.
  if (formData.get("returning") === "1" && !String(formData.get("customer_reason") ?? "").trim()) {
    return { error: "Podaj powód zwrotu dla klienta." };
  }
  const parsed = releaseSchema.safeParse({
    employee_id: formData.get("employee_id"),
    recipient_name: String(formData.get("recipient_name") ?? ""),
    returned_accessories: formData.getAll("returned_accessories").map(String),
    returned_other: formData.get("returned_other") === "on",
    notes: String(formData.get("notes") ?? ""),
    customer_reason: String(formData.get("customer_reason") ?? ""),
    print: readPrint(formData),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  return call(orderId, "release_order", { p_payload: parsed.data });
}

export async function issueDocument(
  orderId: string,
  type: string,
  formData?: FormData,
): Promise<FormResult> {
  await requireStaff();
  const parsed = z.enum(["intake", "release"]).safeParse(type);
  if (!parsed.success) return { error: FAILED };
  if (parsed.data === "intake") return call(orderId, "issue_document", { p_type: parsed.data });
  const print = printSchema.safeParse(readPrint(formData ?? new FormData()));
  if (!print.success) return { error: FAILED };
  return call(orderId, "issue_document", { p_type: parsed.data, p_print: print.data });
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { customerSchema } from "./schema";

const FIELDS = ["first_name", "last_name", "phone", "email", "notes"] as const;
export type CustomerValues = Record<(typeof FIELDS)[number], string>;

export type Duplicate = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
};

export type CustomerState = {
  values: CustomerValues;
  error?: string;
  saved?: boolean;
  duplicates?: Duplicate[];
  duplicatePhone?: string;
};

const SAVE_FAILED = "Nie udało się zapisać. Spróbuj ponownie.";

function read(formData: FormData) {
  const values = Object.fromEntries(
    FIELDS.map((field) => [field, String(formData.get(field) ?? "")]),
  ) as CustomerValues;
  return { values, parsed: customerSchema.safeParse(values) };
}

export async function createCustomer(
  _previous: CustomerState,
  formData: FormData,
): Promise<CustomerState> {
  await requireStaff();
  const { values, parsed } = read(formData);
  if (!parsed.success) return { values, error: parsed.error.issues[0]!.message };

  const supabase = await createClient();
  const phone = parsed.data.phone_normalized;
  // Potwierdzenie dotyczy konkretnego numeru: po jego zmianie sprawdzamy od nowa.
  if (phone && formData.get("confirm_phone") !== phone) {
    const { data, error } = await supabase
      .from("customers")
      .select("id, first_name, last_name, phone, email")
      .eq("phone_normalized", phone)
      .order("last_name")
      .limit(20);
    if (error) {
      logError("customers.duplicates", error);
      return { values, error: SAVE_FAILED };
    }
    if (data.length > 0) return { values, duplicates: data, duplicatePhone: phone };
  }

  const { data, error } = await supabase
    .from("customers")
    .insert(parsed.data)
    .select("id")
    .single();
  if (error) {
    logError("customers.create", error);
    return { values, error: SAVE_FAILED };
  }
  revalidatePath("/klienci");
  redirect(`/klienci/${data.id}`);
}

export async function updateCustomer(
  id: string,
  _previous: CustomerState,
  formData: FormData,
): Promise<CustomerState> {
  await requireStaff();
  const { values, parsed } = read(formData);
  if (!z.guid().safeParse(id).success) return { values, error: SAVE_FAILED };
  if (!parsed.success) return { values, error: parsed.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update(parsed.data)
    .eq("id", id)
    .select("id")
    .single();
  if (error) {
    logError("customers.update", error);
    return { values, error: SAVE_FAILED };
  }
  revalidatePath("/klienci");
  revalidatePath(`/klienci/${id}`);
  return { values, saved: true };
}

export type AnonymizeResult = { error?: string; saved?: boolean };

/** D17: nieodwracalna anonimizacja danych osobowych; tylko admin, z powodem, bez otwartych zleceń. */
export async function anonymizeCustomer(
  customerId: string,
  _previous: AnonymizeResult,
  formData: FormData,
): Promise<AnonymizeResult> {
  await requireAdmin();
  const input = z
    .object({
      customerId: z.guid(),
      reason: z
        .string()
        .trim()
        .min(1, "Podaj powód anonimizacji.")
        .max(500, "Powód: do 500 znaków."),
    })
    .safeParse({ customerId, reason: String(formData.get("reason") ?? "") });
  if (!input.success) return { error: input.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("anonymize_customer", {
    p_customer_id: input.data.customerId,
    p_reason: input.data.reason,
  });
  if (error) {
    logError("anonymize_customer", error);
    if (error.code === "SD002") {
      return {
        error: error.message.includes("otwarte")
          ? "Klient ma otwarte zlecenia. Zamknij je albo odrzuć, potem spróbuj ponownie."
          : "Klient jest już zanonimizowany albo go nie ma. Odśwież stronę.",
      };
    }
    return { error: SAVE_FAILED };
  }
  revalidatePath("/klienci");
  revalidatePath(`/klienci/${input.data.customerId}`);
  return { saved: true };
}

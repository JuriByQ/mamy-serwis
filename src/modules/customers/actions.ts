"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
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
  await requireAdmin();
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
  await requireAdmin();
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

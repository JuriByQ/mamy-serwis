"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { BODY_MAX, CATEGORIES, forcedVisibility, NAME_MAX } from "./templates";

export type TemplateState = { error?: string; saved?: boolean };

const FAILED = "Nie udało się zapisać. Spróbuj ponownie.";
const schema = z.object({
  id: z.guid().nullable(),
  name: z.string().trim().min(1, "Podaj nazwę.").max(NAME_MAX, `Nazwa: do ${NAME_MAX} znaków.`),
  body: z.string().trim().min(1, "Wpisz treść.").max(BODY_MAX, `Treść: do ${BODY_MAX} znaków.`),
  category: z.enum(CATEGORIES.map((category) => category.code) as [string, ...string[]], {
    error: "Wybierz kategorię.",
  }),
  visibility: z.enum(["internal", "public"], { error: "Wybierz widoczność." }),
});

function reason(code: string | undefined) {
  if (code === "23505") return "Szablon o tej nazwie jest już w tej kategorii.";
  if (code === "SD002") return "Widoczność nie pasuje do kategorii albo szablon już nie istnieje.";
  return FAILED;
}

/** `id` puste: nowy szablon. Zapisuje pracownik i admin; widoczność trzeba wybrać świadomie. */
export async function saveTemplate(
  id: string | null,
  _previous: TemplateState,
  formData: FormData,
): Promise<TemplateState> {
  await requireStaff();
  const category = String(formData.get("category") ?? "");
  const parsed = schema.safeParse({
    id,
    name: formData.get("name"),
    body: formData.get("body"),
    category,
    visibility: forcedVisibility(category) ?? formData.get("visibility"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_template", {
    p_id: parsed.data.id as string,
    p_name: parsed.data.name,
    p_body: parsed.data.body,
    p_category: parsed.data.category,
    p_visibility: parsed.data.visibility,
  });
  if (error) {
    logError("templates.save", error);
    return { error: reason(error.code) };
  }
  revalidatePath("/ustawienia");
  revalidatePath("/zlecenia/[id]", "page");
  return { saved: true };
}

/** Wyłączony szablon znika z wybieraka, ale zostaje w Ustawieniach. */
export async function setTemplateActive(id: string, active: boolean): Promise<{ error?: string }> {
  await requireStaff();
  const parsed = z.object({ id: z.guid(), active: z.boolean() }).safeParse({ id, active });
  if (!parsed.success) return { error: FAILED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_template_active", {
    p_id: parsed.data.id,
    p_active: parsed.data.active,
  });
  if (error) {
    logError("templates.set_active", error);
    return { error: FAILED };
  }
  revalidatePath("/ustawienia");
  revalidatePath("/zlecenia/[id]", "page");
  return {};
}

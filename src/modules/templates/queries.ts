import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import type { Template, Visibility } from "./templates";

/**
 * Szablony wszystkich kategorii (także wyłączone). `null`, gdy tabeli nie ma jeszcze w bazie:
 * ekrany działają dalej bez wybieraka.
 */
export async function listTemplates(): Promise<Template[] | null> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("templates")
    .select("id, name, body, visibility, is_active, template_categories(code)")
    .order("name");
  if (error || !data) return null;
  return data.map((row) => {
    const category = row.template_categories as { code: string } | { code: string }[] | null;
    return {
      id: row.id as string,
      name: row.name as string,
      body: row.body as string,
      visibility: row.visibility as Visibility,
      is_active: row.is_active as boolean,
      category: (Array.isArray(category) ? category[0]?.code : category?.code) ?? "",
    };
  });
}

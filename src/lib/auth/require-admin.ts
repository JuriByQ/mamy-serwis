import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "./is-admin";

/** Wywoływać w każdym chronionym layoucie, odczycie i akcji serwerowej. */
export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAdmin(user)) redirect("/logowanie");
  return user;
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "./is-admin";
import { isStaff } from "./roles";

/** Admin albo pracownik. Wywoływać w każdym chronionym odczycie i akcji serwerowej. */
export async function requireStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isStaff(user)) redirect("/logowanie");
  return { user, isAdmin: isAdmin(user) };
}

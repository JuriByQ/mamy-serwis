"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isAdmin } from "@/lib/auth/is-admin";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null; email: string };

const credentials = z.object({ email: z.email(), password: z.string().min(1).max(200) });
const BAD_CREDENTIALS = "Nieprawidłowy e-mail lub hasło.";

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = credentials.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: BAD_CREDENTIALS, email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const unavailable = !error.status || error.status >= 500 || error.status === 429;
    if (unavailable) logError("auth.login", error);
    return {
      error: unavailable
        ? "Logowanie jest chwilowo niedostępne. Spróbuj później."
        : BAD_CREDENTIALS,
      email,
    };
  }

  if (!isAdmin(data.user)) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "To konto nie ma uprawnień administratora.", email };
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/logowanie");
}

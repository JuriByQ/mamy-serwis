"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isStaff } from "@/lib/auth/roles";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { registerSchema } from "./register-schema";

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

  if (!isStaff(data.user)) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "To konto nie ma przypisanej roli.", email };
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/logowanie");
}

export type RegisterState = { error: string | null; email: string; done: boolean };

/**
 * Samodzielna rejestracja. Konto nie ma roli, więc nic nie widzi; rolę nadaje administrator.
 * Odpowiedź jest taka sama dla nowego i istniejącego adresu, żeby nie zdradzać, kto ma konto.
 */
export async function register(
  _previous: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = registerSchema.safeParse({
    email,
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message, email, done: false };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp(parsed.data);
  if (error) {
    if (error.code === "weak_password") {
      return {
        error: "Hasło jest zbyt słabe. Użyj dłuższego, mniej oczywistego.",
        email,
        done: false,
      };
    }
    logError("auth.register", error);
    const message =
      error.status === 429
        ? "Za dużo prób. Spróbuj za chwilę."
        : "Rejestracja jest chwilowo niedostępna. Spróbuj później.";
    return { error: message, email, done: false };
  }
  // Bez potwierdzania adresu Supabase od razu zakłada sesję; konto bez roli i tak nic nie widzi.
  await supabase.auth.signOut({ scope: "local" });
  return { error: null, email: "", done: true };
}

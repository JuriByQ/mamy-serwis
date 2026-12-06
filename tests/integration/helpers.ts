import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";

const env = parseEnv(readFileSync(".env.local", "utf8"));
const url = env.NEXT_PUBLIC_SUPABASE_URL!;

if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Testy integracyjne działają tylko na lokalnym Supabase.");
}

export const users = JSON.parse(readFileSync("tests/fixtures/local-users.local.json", "utf8"));

export const client = () =>
  createClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

export async function signedIn(user: { email: string; password: string }) {
  const supabase = client();
  const { error } = await supabase.auth.signInWithPassword(user);
  if (error) throw error;
  return supabase;
}

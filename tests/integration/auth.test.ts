import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

const env = parseEnv(readFileSync(".env.local", "utf8"));
const url = env.NEXT_PUBLIC_SUPABASE_URL!;

if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Testy integracyjne działają tylko na lokalnym Supabase.");
}

const anonymous = () =>
  createClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

describe("lokalny Supabase Auth", () => {
  it("T03: publiczna rejestracja jest odrzucona", async () => {
    const { data, error } = await anonymous().auth.signUp({
      email: `obcy-${Date.now()}@servicedesk.test`,
      password: "Dlugie-haslo-testowe-123",
    });
    expect(error?.code).toBe("signup_disabled");
    expect(data.user).toBeNull();
  });

  it("logowanie anonimowe jest odrzucone", async () => {
    const { data, error } = await anonymous().auth.signInAnonymously();
    expect(error?.code).toBe("anonymous_provider_disabled");
    expect(data.session).toBeNull();
  });
});

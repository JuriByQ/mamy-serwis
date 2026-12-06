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
  it("T03: samodzielnie założone konto nie ma roli i niczego nie widzi", async () => {
    const client = anonymous();
    const { data, error } = await client.auth.signUp({
      email: `obcy-${Date.now()}@servicedesk.test`,
      password: "Dlugie-haslo-testowe-123",
    });
    expect(error).toBeNull();
    expect(data.user?.app_metadata.role).toBeUndefined();
    // Bez potwierdzenia adresu nie ma sesji; z potwierdzeniem (lokalnie) sprawdzamy, że RLS nic nie pokazuje.
    if (data.session) {
      const orders = await client.from("orders").select("id");
      expect(orders.data ?? []).toEqual([]);
      const accounts = await client.rpc("list_accounts");
      expect(accounts.error?.code).toBe("42501");
      const assign = await client.rpc("assign_employee_account", {
        p_employee_id: data.user!.id,
        p_user_id: data.user!.id,
      });
      expect(assign.error?.code).toBe("42501");
    }
  });

  it("logowanie anonimowe jest odrzucone", async () => {
    const { data, error } = await anonymous().auth.signInAnonymously();
    expect(error?.code).toBe("anonymous_provider_disabled");
    expect(data.session).toBeNull();
  });
});

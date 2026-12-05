import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

const env = parseEnv(readFileSync(".env.local", "utf8"));
const url = env.NEXT_PUBLIC_SUPABASE_URL!;

if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("Testy integracyjne działają tylko na lokalnym Supabase.");
}

const users = JSON.parse(readFileSync("tests/fixtures/local-users.local.json", "utf8"));
const client = () =>
  createClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

async function signedIn(user: { email: string; password: string }) {
  const supabase = client();
  const { error } = await supabase.auth.signInWithPassword(user);
  if (error) throw error;
  return supabase;
}

const TABLES = [
  "customers",
  "employees",
  "service_orders",
  "devices",
  "service_catalog",
  "order_services",
  "monthly_counters",
  "order_status_history",
  "order_assignments",
  "audit_logs",
  "diagnostics",
  "work_logs",
  "documents",
  "order_parts",
];

describe("Data API", () => {
  it.each(TABLES)("T30: anonimowy odczyt %s jest odrzucony", async (table) => {
    const { data, error } = await client().from(table).select("*").limit(1);
    expect(error?.code).toBe("42501");
    expect(data).toBeNull();
  });

  it("administrator odczytuje każdą tabelę", async () => {
    const supabase = await signedIn(users.admin);
    for (const table of TABLES) {
      const { error } = await supabase.from(table).select("*").limit(1);
      expect(error, table).toBeNull();
    }
  });

  it.each(["noRole", "fakeAdmin"])("konto %s nie widzi wpisów audytu", async (name) => {
    const supabase = await signedIn(users[name]);
    const { data, error } = await supabase.from("audit_logs").select("*").limit(1);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

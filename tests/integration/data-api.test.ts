import { describe, expect, it } from "vitest";
import { client, signedIn, users } from "./helpers";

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
  "work_timer_segments",
  "documents",
  "order_parts",
  "quality_checks",
  "order_releases",
  "customer_history",
  "order_note_points",
  "order_customer_messages",
  "template_categories",
  "templates",
  "order_deletions",
  "order_sla_pauses",
  "sla_limits",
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

  it("E8: statystyki są niedostępne dla anonima, a konto bez roli nie widzi liczb", async () => {
    const args = { p_from: "2020-01-01T00:00:00Z", p_to: "2099-01-01T00:00:00Z" };
    for (const name of ["stats_orders", "stats_technicians"]) {
      const anonymous = await client().rpc(name, args);
      expect(anonymous.error?.code, name).toBe("42501");
    }
    const supabase = await signedIn(users.noRole);
    const orders = await supabase.rpc("stats_orders", args);
    expect(orders.error).toBeNull();
    expect(orders.data).toEqual([]);
  });
});

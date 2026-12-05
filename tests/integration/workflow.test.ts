import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { intakeSchema } from "@/modules/intake/schema";
import { searchArgs } from "@/modules/orders/search";
import { client, signedIn, users } from "./helpers";

let admin: SupabaseClient;
let order: { order_id: string; order_number: string };

const change = (supabase: SupabaseClient, from: string, to: string, reason: string | null = null) =>
  supabase.rpc("change_order_status", {
    p_order_id: order.order_id,
    p_expected_from: from,
    p_to: to,
    p_reason: reason,
  });

beforeAll(async () => {
  admin = await signedIn(users.admin);
  const employee = await admin.from("employees").select("id").eq("is_active", true).limit(1);
  const intake = intakeSchema.parse({
    device: { type: "laptop", data_policy: "preserve" },
    services: [{ code: "repair", description: "test integracyjny" }],
    parts: [],
  });
  const { data, error } = await admin.rpc("create_service_order", {
    p_idempotency_key: randomUUID(),
    p_payload: {
      ...intake,
      customer: { last_name: "Statusowy", phone: "444555666", phone_normalized: "444555666" },
      received_by: employee.data![0].id,
      fault_description: "test",
    },
  });
  if (error) throw new Error(error.message);
  order = data[0];
});

describe("statusy i wyszukiwanie przez Data API", () => {
  it.each(["anon", "noRole", "fakeAdmin"])(
    "%s nie zmieni statusu ani nie wyszuka",
    async (name) => {
      const supabase = name === "anon" ? client() : await signedIn(users[name]);
      const changed = await change(supabase, "received", "waiting_diagnostics");
      expect(changed.error?.code).toBe("42501");
      const found = await supabase.rpc("search_orders", searchArgs(order.order_number)).select("*");
      if (name === "anon") expect(found.error?.code).toBe("42501");
      else expect(found.data).toEqual([]);
    },
  );

  it("nie da się zmienić statusu bezpośrednim zapisem", async () => {
    const { error } = await admin
      .from("service_orders")
      .update({ status: "completed" })
      .eq("id", order.order_id);
    expect(error?.code).toBe("42501");
  });

  it("T18: z dwóch równoległych zmian przechodzi jedna", async () => {
    const results = await Promise.all([
      change(admin, "received", "waiting_diagnostics"),
      change(admin, "received", "cancelled", "równolegle"),
    ]);
    expect(results.map((r) => r.error?.code ?? "ok").sort()).toEqual(["SD003", "ok"]);
    const history = await admin
      .from("order_status_history")
      .select("id")
      .eq("order_id", order.order_id)
      .eq("from_status", "received");
    expect(history.data).toHaveLength(1);
  });

  it("liczenie wyników wyszukiwania i listy z filtrem", async () => {
    const found = await admin
      .rpc("search_orders", searchArgs("+48 444-555-666"), { count: "exact", head: true })
      .eq("id", order.order_id);
    expect(found.error).toBeNull();
    expect(found.count).toBe(1);
    const listed = await admin
      .from("order_list")
      .select("*", { count: "exact", head: true })
      .eq("id", order.order_id)
      .is("assigned_technician", null);
    expect(listed.count).toBe(1);
  });
});

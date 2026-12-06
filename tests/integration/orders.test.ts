import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { intakeSchema } from "@/modules/intake/schema";
import { CLOSED, todayInWarsaw } from "@/modules/orders/status";
import { attentionFilter, inProgressFilter } from "@/modules/orders/views";
import { client, signedIn, users } from "./helpers";

let admin: SupabaseClient;
let customerId: string;
let receiver: string;
let technician: string;

function payload(type: string, extra: Record<string, unknown> = {}) {
  const intake = intakeSchema.parse({
    device: { type, data_policy: "preserve", producer: "Test" },
    services: [{ code: "repair", description: "test integracyjny" }],
    parts: [],
  });
  return {
    ...intake,
    customer_id: customerId,
    received_by: receiver,
    fault_description: "test",
    ...extra,
  };
}

async function create(body: object, key: string = randomUUID()) {
  const { data, error } = await admin.rpc("create_service_order", {
    p_idempotency_key: key,
    p_payload: body,
  });
  if (error) throw new Error(`${error.code} ${error.message}`);
  return data[0] as { order_id: string; order_number: string };
}

beforeAll(async () => {
  admin = await signedIn(users.admin);
  const employees = await admin.from("employees").select("id").eq("is_active", true).limit(2);
  [receiver, technician] = employees.data!.map((row) => row.id);
  const customer = await admin
    .from("customers")
    .insert({ last_name: "Integracyjny", phone: "111222333", phone_normalized: "111222333" })
    .select("id")
    .single();
  customerId = customer.data!.id;
});

describe("tworzenie zleceń przez Data API", () => {
  it.each(["laptop", "desktop", "gpu", "smartphone"])(
    "T07–T10, T13: %s bez technika",
    async (type) => {
      const order = await create(payload(type));
      const { data } = await admin
        .from("service_orders")
        .select("order_number, assigned_technician, devices(type, producer), order_assignments(id)")
        .eq("id", order.order_id)
        .single();
      expect(data).toMatchObject({
        order_number: order.order_number,
        assigned_technician: null,
        devices: { type, producer: "Test" },
        order_assignments: [],
      });
    },
  );

  it("T11, T12: wiele usług, przyjmujący osobno od technika, części ze schematu", async () => {
    const intake = intakeSchema.parse({
      device: { type: "desktop", data_policy: "not_applicable" },
      services: [
        { code: "pc_build", description: "budowa" },
        { code: "upgrade", description: "RAM" },
      ],
      parts: [
        { category: "ram", name: "DDR5", quantity: "2", supplied_by: "shop", unit_price: "249,99" },
      ],
    });
    const order = await create({ ...payload("desktop"), ...intake, technician });
    const { data } = await admin
      .from("service_orders")
      .select(
        "received_by, assigned_technician, order_services(description), order_parts(name, quantity, unit_price)",
      )
      .eq("id", order.order_id)
      .single();
    expect(data).toMatchObject({
      received_by: receiver,
      assigned_technician: technician,
      order_parts: [{ name: "DDR5", quantity: 2, unit_price: 249.99 }],
    });
    expect(data!.order_services).toHaveLength(2);
  });

  it("T15: 50 równoczesnych zapisów daje 50 różnych numerów", async () => {
    const orders = await Promise.all(Array.from({ length: 50 }, () => create(payload("gpu"))));
    expect(new Set(orders.map((order) => order.order_number)).size).toBe(50);
  });

  it("T16: 10 równoczesnych ponowień daje jedno zlecenie", async () => {
    const key = randomUUID();
    const body = payload("smartphone");
    const orders = await Promise.all(Array.from({ length: 10 }, () => create(body, key)));
    expect(new Set(orders.map((order) => order.order_id)).size).toBe(1);
    const { count } = await admin
      .from("service_orders")
      .select("id", { count: "exact", head: true })
      .eq("idempotency_key", key);
    expect(count).toBe(1);
  });

  it.each(["anon", "noRole", "fakeAdmin"] as const)(
    "%s nie utworzy ani nie przypisze",
    async (name) => {
      const supabase = name === "anon" ? client() : await signedIn(users[name]);
      const created = await supabase.rpc("create_service_order", {
        p_idempotency_key: randomUUID(),
        p_payload: payload("gpu"),
      });
      expect(created.error?.code).toBe("42501");
      const assigned = await supabase.rpc("assign_technician", {
        p_order_id: randomUUID(),
        p_employee_id: null,
      });
      expect(assigned.error?.code).toBe("42501");
    },
  );
});

describe("U1: „Wymaga reakcji” i „W toku” dzielą otwarte bez powtórzeń", () => {
  it("każde otwarte zlecenie jest dokładnie na jednej z dwóch list", async () => {
    const today = todayInWarsaw();
    await create(payload("laptop"));
    await create(payload("laptop", { technician }));
    await create(payload("laptop", { technician, priority: "urgent" }));
    await create(payload("laptop", { technician, due_date: "2020-01-01" }));
    await create(payload("laptop", { technician, due_date: "2999-01-01" }));

    const open = () =>
      admin
        .from("order_list")
        .select("id")
        .eq("customer_id", customerId)
        .not("status", "in", `(${CLOSED.join(",")})`);
    const ids = (result: { data: { id: string }[] | null; error: unknown }) => {
      expect(result.error).toBeNull();
      return result.data!.map((row) => row.id).sort();
    };
    const attention = ids(await open().or(attentionFilter(today)));
    const rest = ids(
      await open()
        .not("assigned_technician", "is", null)
        .neq("priority", "urgent")
        .or(inProgressFilter(today)),
    );
    expect(attention.length).toBeGreaterThanOrEqual(3);
    expect(rest.length).toBeGreaterThanOrEqual(2);
    expect([...attention, ...rest].sort()).toEqual(ids(await open()));
  });
});

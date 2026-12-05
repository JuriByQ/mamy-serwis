import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { ACCESSORIES, DAMAGE, DEVICE_TYPES } from "@/modules/devices/options";
import { deviceSchema } from "@/modules/devices/schema";

// Lokalny kontener bazy; wszystko w transakcji, która jest wycofywana.
function roundTrip(row: Record<string, unknown>) {
  const columns = Object.keys(row).join(", ");
  const json = JSON.stringify(row).replaceAll("'", "''");
  const sql = `begin;
    insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a9', 'rt@servicedesk.test');
    insert into customers (id, last_name, phone, phone_normalized) values ('00000000-0000-0000-0000-0000000000c9', 'RT', '123', '123');
    insert into service_orders (id, order_number, idempotency_key, request_hash, customer_id, received_by, actor_id, fault_description)
      select '00000000-0000-0000-0000-0000000000f9', 'serwis234628/2099/03/00001', gen_random_uuid(), 'h',
      '00000000-0000-0000-0000-0000000000c9', id, '00000000-0000-0000-0000-0000000000a9', 'x' from employees where is_active limit 1;
    insert into devices (order_id, ${columns}) select '00000000-0000-0000-0000-0000000000f9', ${columns}
      from jsonb_populate_record(null::devices, '${json}');
    select to_jsonb(d) from devices d where order_id = '00000000-0000-0000-0000-0000000000f9';
    rollback;`;
  const output = execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_mamy-serwis",
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-qAt",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: sql, encoding: "utf8" },
  );
  return JSON.parse(output.trim());
}

describe("zapis i odczyt urządzenia", () => {
  it.each(DEVICE_TYPES.map((item) => item.value))("%s: baza oddaje to, co dał schemat", (type) => {
    const text = "wartość 'testowa'";
    const row = deviceSchema.parse({
      type,
      data_policy: "preserve",
      producer: text,
      model: text,
      serial_number: text,
      operating_system: text,
      cpu: text,
      gpu: text,
      motherboard: text,
      ram: text,
      psu: text,
      disk: text,
      visual_condition: text,
      notes: text,
      powers_on: "no",
      has_access_lock: "yes",
      access_data_provided: "yes",
      damage: DAMAGE[type].map((item) => item.code),
      damage_other: text,
      accessories: ACCESSORIES[type].map((item) => item.code),
      accessories_other: text,
    });
    expect(roundTrip(row)).toMatchObject(row);
  });
});

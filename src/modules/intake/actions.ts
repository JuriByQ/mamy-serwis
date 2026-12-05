"use server";

import { requireAdmin } from "@/lib/auth/require-admin";
import { listServices } from "@/modules/services/queries";
import { intakeSchema } from "./schema";

export type IntakeState = { errors?: string[]; ok?: boolean };

const all = (formData: FormData, name: string) => formData.getAll(name).map(String);

/** Sprawdza dane przyjęcia. Zapis zlecenia dojdzie w P0.7 i P0.8. */
export async function checkIntake(
  _previous: IntakeState,
  formData: FormData,
): Promise<IntakeState> {
  await requireAdmin();
  const names = all(formData, "part_name");
  const column = (name: string) => all(formData, name);
  const category = column("part_category");
  const quantity = column("part_quantity");
  const serial = column("part_serial");
  const supplier = column("part_supplier");
  const price = column("part_price");

  const parsed = intakeSchema.safeParse({
    device: {
      ...Object.fromEntries([...formData].filter(([, value]) => typeof value === "string")),
      damage: all(formData, "damage"),
      accessories: all(formData, "accessories"),
    },
    services: all(formData, "service").map((code) => ({
      code,
      description: String(formData.get(`description:${code}`) ?? ""),
    })),
    parts: names.map((name, index) => ({
      name,
      category: category[index],
      quantity: quantity[index],
      serial_number: serial[index],
      supplied_by: supplier[index],
      unit_price: price[index],
    })),
  });
  if (!parsed.success) {
    return { errors: [...new Set(parsed.error.issues.map((issue) => issue.message))] };
  }

  const active = (await listServices()).filter((service) => service.is_active);
  if (parsed.data.services.some(({ code }) => !active.some((service) => service.code === code))) {
    return { errors: ["Wybrana usługa nie jest już dostępna. Odśwież stronę."] };
  }
  return { ok: true };
}

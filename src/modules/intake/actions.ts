"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Section } from "@/components/details";
import { requireStaff } from "@/lib/auth/require-staff";
import { logError } from "@/lib/log-error";
import { createClient } from "@/lib/supabase/server";
import { displayName } from "@/modules/customers/display-name";
import {
  countOrdersByCustomer,
  findCustomersByPhone,
  getCustomer,
  listCustomers,
} from "@/modules/customers/queries";
import { customerSchema } from "@/modules/customers/schema";
import { describeDevice } from "@/modules/devices/describe";
import { listEmployees } from "@/modules/employees/queries";
import { detailsSchema } from "@/modules/orders/schema";
import { formatDay, priorityLabel } from "@/modules/orders/status";
import { listServices } from "@/modules/services/queries";
import { describeParts } from "./describe-part";
import { intakeSchema } from "./schema";
import { errorFields, errorStep } from "./steps";

export type CustomerChoice = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  /** Liczba zleceń klienta; tylko w wynikach wyszukiwania. */
  orders?: number;
};

export type CheckState = {
  errors?: string[];
  /** Krok, na którym trzeba coś poprawić, i nazwy pól z błędami. */
  step?: 1 | 2 | 3;
  fields?: string[];
  summary?: Section[];
  duplicates?: CustomerChoice[];
  duplicatePhone?: string;
};

const all = (formData: FormData, name: string) => formData.getAll(name).map(String);
const text = (formData: FormData, name: string) => String(formData.get(name) ?? "");
const NO_CUSTOMER = "Wybierz klienta albo dodaj nowego.";

function readCustomer(formData: FormData) {
  if (text(formData, "customer_mode") === "new") {
    const parsed = customerSchema.safeParse({
      first_name: text(formData, "customer_first_name"),
      last_name: text(formData, "customer_last_name"),
      phone: text(formData, "customer_phone"),
      email: text(formData, "customer_email"),
      notes: "",
    });
    return parsed.success
      ? { value: { customer: parsed.data }, errors: [] }
      : { errors: parsed.error.issues.map((issue) => issue.message) };
  }
  const id = z.guid().safeParse(formData.get("customer_id"));
  return id.success ? { value: { customer_id: id.data }, errors: [] } : { errors: [NO_CUSTOMER] };
}

function readIntake(formData: FormData) {
  const column = (name: string) => all(formData, name);
  const category = column("part_category");
  const quantity = column("part_quantity");
  const serial = column("part_serial");
  const supplier = column("part_supplier");
  const price = column("part_price");
  return intakeSchema.safeParse({
    device: {
      ...Object.fromEntries([...formData].filter(([, value]) => typeof value === "string")),
      damage: column("damage"),
      accessories: column("accessories"),
    },
    services: column("service").map((code) => ({
      code,
      description: text(formData, `description:${code}`),
    })),
    parts: column("part_name").map((name, index) => ({
      name,
      category: category[index],
      quantity: quantity[index],
      serial_number: serial[index],
      supplied_by: supplier[index],
      unit_price: price[index],
    })),
  });
}

/** Waliduje cały formularz i sprawdza, czy wybrane pozycje nadal są dostępne. */
async function read(formData: FormData) {
  const customer = readCustomer(formData);
  const intake = readIntake(formData);
  const details = detailsSchema.safeParse(
    Object.fromEntries(
      ["received_by", "technician", "fault_description", "priority", "due_date"].map((name) => [
        name,
        text(formData, name),
      ]),
    ),
  );
  if (!customer.value || !intake.success || !details.success) {
    const messages = [
      ...customer.errors,
      ...(intake.error?.issues ?? []).map((issue) => issue.message),
      ...(details.error?.issues ?? []).map((issue) => issue.message),
    ];
    const paths = (intake.error?.issues ?? []).map((issue) => issue.path);
    return {
      errors: [...new Set(messages)],
      step: errorStep({ customer: !customer.value, intake: paths, details: !details.success }),
      fields: errorFields(paths),
    };
  }

  const [services, employees] = await Promise.all([listServices(), listEmployees()]);
  const chosen = intake.data.services.map(({ code, description }) => ({
    service: services.find((item) => item.code === code && item.is_active),
    description,
  }));
  const employee = (id: string) => employees.find((item) => item.id === id && item.is_active);
  const receiver = employee(details.data.received_by);
  const technician = details.data.technician ? employee(details.data.technician) : null;
  if (chosen.some((item) => !item.service) || !receiver || technician === undefined) {
    return {
      errors: ["Wybrany pracownik lub usługa nie są już dostępni. Odśwież stronę."],
      step: 3 as const,
    };
  }

  const person =
    "customer" in customer.value
      ? customer.value.customer
      : await getCustomer(customer.value.customer_id);
  if (!person) return { errors: [NO_CUSTOMER], step: 1 as const };

  const { fault_description, priority, due_date } = details.data;
  const summary: Section[] = [
    {
      title: "Klient",
      rows: [
        ["Osoba", displayName(person)],
        ["Telefon", person.phone ?? "brak"],
        ["E-mail", person.email ?? "brak"],
        ["Rodzaj", "customer" in customer.value ? "nowy klient" : "istniejący klient"],
      ],
    },
    {
      title: "Przyjęcie",
      rows: [
        ["Opis usterki", fault_description],
        ["Osoba przyjmująca", receiver.name],
        ["Technik", technician?.name ?? "Nieprzypisany"],
        ["Priorytet", priorityLabel(priority)],
        ["Termin", due_date ? formatDay(due_date) : "bez terminu"],
      ],
    },
    { title: "Urządzenie", rows: describeDevice(intake.data.device) },
    {
      title: "Usługi",
      rows: chosen.map((item) => [item.service!.name, item.description]),
    },
  ];
  const parts = describeParts(intake.data.parts);
  if (parts.length > 0) {
    summary.push({ title: "Części", rows: parts });
  }

  return { payload: { ...customer.value, ...details.data, ...intake.data }, summary };
}

export async function checkIntake(_previous: CheckState, formData: FormData): Promise<CheckState> {
  await requireStaff();
  const result = await read(formData);
  if (!result.payload) {
    return { errors: result.errors, step: result.step, fields: result.fields };
  }

  const fresh = "customer" in result.payload ? result.payload.customer : undefined;
  if (fresh?.phone_normalized) {
    const phone = fresh.phone_normalized;
    if (formData.get("confirm_phone") !== phone) {
      const duplicates = await findCustomersByPhone(phone);
      if (duplicates.length > 0) return { step: 1, duplicates, duplicatePhone: phone };
    }
  }
  return { summary: result.summary };
}

export async function createOrder(
  _previous: { errors?: string[] },
  formData: FormData,
): Promise<{ errors?: string[] }> {
  await requireStaff();
  const key = z.guid().safeParse(formData.get("idempotency_key"));
  const result = await read(formData);
  if (!result.payload) return { errors: result.errors };
  if (!key.success) return { errors: ["Odśwież stronę i spróbuj ponownie."] };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_service_order", {
    p_idempotency_key: key.data,
    p_payload: result.payload,
  });
  if (error) {
    logError("create_service_order", error);
    const messages: Record<string, string> = {
      SD001:
        "To zgłoszenie mogło już zostać zapisane przed zmianami. Sprawdź klienta, zanim wypełnisz nowe.",
      P0001: "Wybrany pracownik lub usługa nie są już dostępni. Odśwież stronę.",
    };
    return {
      errors: [messages[error.code] ?? "Nie udało się zapisać zlecenia. Spróbuj ponownie."],
    };
  }
  const id = (data as { order_id: string }[])[0]!.order_id;
  revalidatePath("/klienci");
  redirect(`/zlecenia/${id}?zapisano=1`);
}

export async function findCustomers(query: string): Promise<CustomerChoice[]> {
  await requireStaff();
  const parsed = z.string().trim().min(1).max(100).safeParse(query);
  if (!parsed.success) return [];
  const people = (await listCustomers(parsed.data)).slice(0, 10);
  const counts = await countOrdersByCustomer(people.map((person) => person.id));
  return people.map((person) => ({ ...person, orders: counts[person.id] ?? 0 }));
}

import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { countOrdersByCustomer, getCustomer } from "@/modules/customers/queries";
import { listEmployees } from "@/modules/employees/queries";
import { IntakeForm } from "@/modules/intake/intake-form";
import { listServices } from "@/modules/services/queries";

export const metadata: Metadata = { title: "Nowe zlecenie" };

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ klient?: string | string[] }>;
}) {
  const { klient } = await searchParams;
  const [services, employees, person] = await Promise.all([
    listServices(),
    listEmployees(),
    typeof klient === "string" ? getCustomer(klient) : null,
  ]);
  const customer = person
    ? { ...person, orders: (await countOrdersByCustomer([person.id]))[person.id] ?? 0 }
    : null;

  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Nowe zlecenie</h1>
      <IntakeForm
        services={services.filter((service) => service.is_active)}
        employees={employees.filter((employee) => employee.is_active)}
        idempotencyKey={randomUUID()}
        customer={customer}
      />
    </section>
  );
}

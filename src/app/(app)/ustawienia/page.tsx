import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/require-staff";
import { AddEmployeeForm, EmployeeRow } from "@/modules/employees/employee-forms";
import { listEmployees, listLinkedEmployeeIds } from "@/modules/employees/queries";
import { listServices } from "@/modules/services/queries";
import { ServiceRow } from "@/modules/services/service-row";

export const metadata: Metadata = { title: "Ustawienia" };

export default async function SettingsPage() {
  // D33: pracownicy i katalog usług należą do admina.
  const { isAdmin } = await requireStaff();
  if (!isAdmin) redirect("/");
  const [employees, services, linked] = await Promise.all([
    listEmployees(),
    listServices(),
    listLinkedEmployeeIds(),
  ]);

  return (
    <section className="max-w-2xl">
      <h1 className="text-2xl font-semibold">Ustawienia</h1>
      <h2 id="employees" className="mt-6 text-lg font-semibold">
        Pracownicy
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Pracowników nie usuwamy. Nieaktywnego nie można wybrać w nowych wpisach, ale zostaje w
        historii.
      </p>
      <ul aria-labelledby="employees" className="mt-4 bg-card divide-y rounded-xl border">
        {employees.map((employee) => (
          <EmployeeRow
            key={`${employee.id}-${employee.name}`}
            employee={employee}
            hasAccount={linked.has(employee.id)}
          />
        ))}
      </ul>
      <AddEmployeeForm />
      <h2 id="services" className="mt-10 text-lg font-semibold">
        Usługi
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Nieaktywnej usługi nie można wybrać w nowym zleceniu.
      </p>
      <ul aria-labelledby="services" className="mt-4 bg-card divide-y rounded-xl border">
        {services.map((service) => (
          <ServiceRow key={service.id} service={service} />
        ))}
      </ul>
    </section>
  );
}

import type { Metadata } from "next";
import { AddEmployeeForm, EmployeeRow } from "@/modules/employees/employee-forms";
import { listEmployees } from "@/modules/employees/queries";

export const metadata: Metadata = { title: "Ustawienia" };

export default async function SettingsPage() {
  const employees = await listEmployees();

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
      <ul aria-labelledby="employees" className="mt-4 divide-y rounded-md border">
        {employees.map((employee) => (
          <EmployeeRow key={`${employee.id}-${employee.name}`} employee={employee} />
        ))}
      </ul>
      <AddEmployeeForm />
    </section>
  );
}

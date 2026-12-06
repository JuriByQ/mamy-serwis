import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/require-staff";
import { AddEmployeeForm, EmployeeRow } from "@/modules/employees/employee-forms";
import { listAccounts, listEmployees } from "@/modules/employees/queries";
import { listServices } from "@/modules/services/queries";
import { listSlaLimits } from "@/modules/sla/queries";
import { SlaSettings } from "@/modules/sla/sla-settings";
import { ServiceRow } from "@/modules/services/service-row";
import { listTemplates } from "@/modules/templates/queries";
import { TemplateSettings } from "@/modules/templates/template-settings";

export const metadata: Metadata = { title: "Ustawienia" };

/** D33: pracownicy, konta i katalog usług należą do admina. */
async function AdminSettings() {
  const [employees, services, accounts] = await Promise.all([
    listEmployees(),
    listServices(),
    listAccounts(),
  ]);
  const available =
    accounts?.filter((account) => account.employee_id === null && account.confirmed) ?? null;

  return (
    <>
      <h2 id="employees" className="mt-10 text-lg font-semibold">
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
            linked={accounts?.find((account) => account.employee_id === employee.id)}
            available={available}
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
    </>
  );
}

export default async function SettingsPage() {
  // E3: szablony prowadzi też pracownik; reszta Ustawień jest tylko dla admina.
  const { isAdmin } = await requireStaff();
  const [templates, limits] = await Promise.all([listTemplates(), listSlaLimits()]);

  return (
    <section className="max-w-2xl">
      <h1 className="text-2xl font-semibold">Ustawienia</h1>
      <h2 id="templates" className="mt-6 text-lg font-semibold">
        Szablony
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Szablon wstawia kopię tekstu do pola; późniejsza zmiana szablonu nie zmienia wpisów.
        Szablonów nie usuwamy, tylko wyłączamy.
      </p>
      <TemplateSettings templates={templates} />
      {limits && (
        <>
          <h2 id="sla" className="mt-10 text-lg font-semibold">
            Limity SLA
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Czas kalendarzowy w godzinach, bez pauz „czeka na klienta” i „czeka na części”.
            Przekroczenie pokazujemy dopiero po ustaleniu limitu dla priorytetu.
            {!isAdmin && " Limity zmienia administrator."}
          </p>
          <SlaSettings limits={limits} editable={isAdmin} />
        </>
      )}
      {isAdmin && <AdminSettings />}
    </section>
  );
}

import { cn } from "cn";
import { field } from "@/lib/field";
import type { DeviceType } from "@/modules/devices/options";
import type { Employee } from "@/modules/employees/queries";
import { PRIORITIES } from "@/modules/orders/status";
import type { Service } from "@/modules/services/queries";
import { PartsList } from "./parts-list";
import { Toggle } from "./toggles";

const label = "block text-sm font-medium";
const group = "bg-card space-y-3 rounded-xl border p-4";

/** Krok 3: usterka, usługi (z listą części przy składaniu komputera) i dane przyjęcia. */
export function StepService({
  type,
  services,
  selected,
  onSelected,
  building,
  employees,
  onBackToDevice,
}: {
  type: DeviceType | "";
  services: Service[];
  selected: string[];
  onSelected: (codes: string[]) => void;
  building: boolean;
  employees: Employee[];
  onBackToDevice: () => void;
}) {
  return (
    <div className="space-y-4">
      <label className={label}>
        Opis usterki (zgłoszony przez klienta)
        <textarea
          className={cn(field, "py-2")}
          name="fault_description"
          rows={3}
          maxLength={2000}
        />
      </label>

      {type ? (
        <fieldset className={group}>
          <legend className="px-1 font-semibold">Usługi</legend>
          <div className="flex flex-wrap gap-2">
            {services.map((service) => (
              <Toggle
                key={service.code}
                type="checkbox"
                name="service"
                value={service.code}
                label={service.name}
                checked={selected.includes(service.code)}
                onChange={(checked) =>
                  onSelected(
                    checked
                      ? [...selected, service.code]
                      : selected.filter((code) => code !== service.code),
                  )
                }
              />
            ))}
          </div>
          {services
            .filter((service) => selected.includes(service.code))
            .map((service) => (
              <textarea
                key={service.code}
                className={cn(field, "py-2")}
                name={`description:${service.code}`}
                aria-label={`Opis: ${service.name}`}
                placeholder={`Opis: ${service.name}`}
                rows={2}
                maxLength={1000}
              />
            ))}
        </fieldset>
      ) : (
        <p className="text-muted-foreground text-sm">
          Najpierw wybierz typ urządzenia w{" "}
          <button type="button" className="underline" onClick={onBackToDevice}>
            kroku „Urządzenie”
          </button>
          .
        </p>
      )}

      {/* Lista zostaje w drzewie, żeby chwilowa zmiana wyboru nie skasowała części. */}
      <PartsList visible={building} />

      <fieldset className={group}>
        <legend className="px-1 font-semibold">Przyjęcie</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Osoba przyjmująca
            <select className={field} name="received_by" defaultValue="">
              <option value="">Wybierz…</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Technik
            <select className={field} name="technician" defaultValue="">
              <option value="">Nieprzypisany</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Priorytet
            <select className={field} name="priority" defaultValue="normal">
              {PRIORITIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Termin (opcjonalny)
            <input className={field} type="date" name="due_date" />
          </label>
        </div>
      </fieldset>
    </div>
  );
}

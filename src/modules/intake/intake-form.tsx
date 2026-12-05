"use client";

import { cn } from "cn";
import { startTransition, useActionState, useRef, useState, type FormEvent } from "react";
import { Details } from "@/components/details";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import {
  ACCESSORIES,
  DAMAGE,
  DATA_POLICIES,
  DEVICE_TYPES,
  FIELD_LABELS,
  FIELDS,
  LOCKABLE,
  type DeviceType,
} from "@/modules/devices/options";
import type { Service } from "@/modules/services/queries";
import { displayName } from "@/modules/customers/display-name";
import type { Employee } from "@/modules/employees/queries";
import { PRIORITIES } from "@/modules/orders/status";
import { checkIntake, createOrder, type CustomerChoice } from "./actions";
import { CustomerPicker } from "./customer-picker";
import { PartsList } from "./parts-list";
import { PC_BUILD } from "./schema";

const label = "block text-sm font-medium";
const check = "flex min-h-11 items-center gap-2 text-sm";
const group = "space-y-3 rounded-md border p-4";

function Answer({ name, children }: { name: string; children: string }) {
  return (
    <label className={label}>
      {children}
      <select className={field} name={name} defaultValue="">
        <option value="">Nie sprawdzono</option>
        <option value="yes">Tak</option>
        <option value="no">Nie</option>
      </select>
    </label>
  );
}

function Checklist({
  legend,
  name,
  options,
}: {
  legend: string;
  name: string;
  options: { code: string; label: string }[];
}) {
  return (
    <fieldset className={group}>
      <legend className="px-1 font-semibold">{legend}</legend>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.code} className={check}>
            <input type="checkbox" className="size-5" name={name} value={option.code} />
            {option.label}
          </label>
        ))}
      </div>
      <label className={label}>
        Inne
        <input className={field} name={`${name}_other`} maxLength={500} />
      </label>
    </fieldset>
  );
}

function Errors({ errors }: { errors: string[] }) {
  return (
    <div role="alert" className="border-destructive text-destructive rounded-md border p-4">
      <ul className="list-inside list-disc text-sm">
        {errors.map((error) => (
          <li key={error}>{error}</li>
        ))}
      </ul>
    </div>
  );
}

type Props = {
  services: Service[];
  employees: Employee[];
  idempotencyKey: string;
  customer: CustomerChoice | null;
};

export function IntakeForm({ services, employees, idempotencyKey, customer }: Props) {
  const [state, runCheck, checking] = useActionState(checkIntake, {});
  const [saveState, save, saving] = useActionState(createOrder, {});
  const [type, setType] = useState<DeviceType | "">("");
  const [selected, setSelected] = useState<string[]>([]);
  const [picked, setPicked] = useState<CustomerChoice | null>(customer);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [editing, setEditing] = useState(true);
  // Jeden klucz na otwarty formularz: ponowione wysłanie nie utworzy drugiego zlecenia.
  const [key] = useState(idempotencyKey);
  const form = useRef<HTMLFormElement>(null);

  const summary = editing ? undefined : state.summary;
  const duplicates = editing ? undefined : state.duplicates;

  function send(action: (data: FormData) => void, extra: Record<string, string> = {}) {
    const data = new FormData(form.current!);
    for (const [name, value] of Object.entries(extra)) data.set(name, value);
    startTransition(() => action(data));
  }

  // `onSubmit` zamiast `action`, żeby React nie czyścił pól po sprawdzeniu.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEditing(false);
    send(runCheck);
  }

  const offered = services.filter((service) => service.code !== PC_BUILD || type === "desktop");
  const building = type === "desktop" && selected.includes(PC_BUILD);

  return (
    <form ref={form} onSubmit={submit} method="post" className="mt-6 space-y-6" noValidate>
      <input type="hidden" name="idempotency_key" value={key} />
      <div hidden={Boolean(summary)} className="space-y-6">
        <CustomerPicker mode={mode} onMode={setMode} picked={picked} onPick={setPicked} />
        <label className={label}>
          Typ urządzenia
          <select
            className={field}
            name="type"
            value={type}
            onChange={(event) => setType(event.target.value as DeviceType | "")}
          >
            <option value="">Wybierz…</option>
            {DEVICE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {type && (
          <>
            <fieldset className={group}>
              <legend className="px-1 font-semibold">Urządzenie</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {FIELDS[type].map((name) => (
                  <label key={name} className={label}>
                    {type === "smartphone" && name === "serial_number"
                      ? "Numer seryjny lub IMEI"
                      : FIELD_LABELS[name]}
                    <input className={field} name={name} maxLength={200} />
                  </label>
                ))}
                <label className={label}>
                  Co z danymi
                  <select className={field} name="data_policy" defaultValue="">
                    <option value="">Wybierz…</option>
                    {DATA_POLICIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <Answer name="powers_on">Czy się uruchamia?</Answer>
                {LOCKABLE.includes(type) && (
                  <>
                    <Answer name="has_access_lock">Czy ma blokadę dostępu?</Answer>
                    <Answer name="access_data_provided">
                      Czy klient przekazał dane dostępowe?
                    </Answer>
                  </>
                )}
              </div>
              <label className={label}>
                Stan wizualny
                <input className={field} name="visual_condition" maxLength={1000} />
              </label>
              <label className={label}>
                Uwagi
                <textarea className={cn(field, "py-2")} name="notes" rows={2} maxLength={2000} />
              </label>
              <p className="text-muted-foreground text-sm">
                Nie wpisuj tu haseł, PIN-ów ani kodów blokady.
              </p>
            </fieldset>

            <Checklist
              key={`damage-${type}`}
              legend="Uszkodzenia przy przyjęciu"
              name="damage"
              options={DAMAGE[type]}
            />
            <Checklist
              key={`accessories-${type}`}
              legend="Akcesoria"
              name="accessories"
              options={ACCESSORIES[type]}
            />

            <fieldset className={group}>
              <legend className="px-1 font-semibold">Usługi</legend>
              {offered.map((service) => (
                <div key={service.code}>
                  <label className={check}>
                    <input
                      type="checkbox"
                      className="size-5"
                      name="service"
                      value={service.code}
                      checked={selected.includes(service.code)}
                      onChange={(event) =>
                        setSelected((codes) =>
                          event.target.checked
                            ? [...codes, service.code]
                            : codes.filter((code) => code !== service.code),
                        )
                      }
                    />
                    {service.name}
                  </label>
                  {selected.includes(service.code) && (
                    <textarea
                      className={cn(field, "py-2")}
                      name={`description:${service.code}`}
                      aria-label={`Opis: ${service.name}`}
                      placeholder="Opis usługi"
                      rows={2}
                      maxLength={1000}
                    />
                  )}
                </div>
              ))}
            </fieldset>
          </>
        )}

        {/* Lista zostaje w drzewie, żeby chwilowa zmiana wyboru nie skasowała części. */}
        <PartsList visible={building} />

        <fieldset className={group}>
          <legend className="px-1 font-semibold">Przyjęcie</legend>
          <label className={label}>
            Opis usterki (zgłoszony przez klienta)
            <textarea
              className={cn(field, "py-2")}
              name="fault_description"
              rows={3}
              maxLength={2000}
            />
          </label>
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

        {!editing && state.errors && !checking && <Errors errors={state.errors} />}
        {duplicates && !checking && (
          <div role="alert" className="border-destructive space-y-2 rounded-md border p-4 text-sm">
            <p className="font-medium">Ten numer jest już w bazie. Kogo dotyczy zlecenie?</p>
            <div className="flex flex-wrap gap-2">
              {duplicates.map((person) => (
                <Button
                  key={person.id}
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => {
                    setPicked(person);
                    setMode("existing");
                    setEditing(true);
                  }}
                >
                  Wybierz: {displayName(person)} ({person.phone})
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => send(runCheck, { confirm_phone: state.duplicatePhone! })}
              >
                To inna osoba, dodaj nową
              </Button>
            </div>
          </div>
        )}
        <Button type="submit" disabled={checking} className="min-h-11">
          {checking ? "Sprawdzanie…" : "Przejdź do podsumowania"}
        </Button>
      </div>

      {summary && (
        <section aria-labelledby="summary" className="space-y-4">
          <h2 id="summary" className="text-lg font-semibold">
            Podsumowanie przed zapisem
          </h2>
          <Details sections={summary} />
          {saveState.errors && !saving && <Errors errors={saveState.errors} />}
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              className="min-h-11"
              disabled={saving || checking}
              onClick={() => send(save)}
            >
              {saving ? "Zapisywanie…" : "Zapisz zlecenie"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={saving}
              onClick={() => setEditing(true)}
            >
              Wróć do edycji
            </Button>
          </div>
        </section>
      )}
    </form>
  );
}

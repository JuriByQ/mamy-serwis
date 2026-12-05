"use client";

import { cn } from "cn";
import { startTransition, useActionState, useState, type FormEvent } from "react";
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
import { checkIntake } from "./actions";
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

export function IntakeForm({ services }: { services: Service[] }) {
  const [state, action, pending] = useActionState(checkIntake, {});
  const [type, setType] = useState<DeviceType | "">("");
  const [selected, setSelected] = useState<string[]>([]);

  // `onSubmit` zamiast `action`, żeby React nie czyścił pól po sprawdzeniu.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  const offered = services.filter((service) => service.code !== PC_BUILD || type === "desktop");
  const building = type === "desktop" && selected.includes(PC_BUILD);

  return (
    <form onSubmit={submit} method="post" className="mt-6 space-y-6" noValidate>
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
                  <Answer name="access_data_provided">Czy klient przekazał dane dostępowe?</Answer>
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

      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? "Sprawdzanie…" : "Sprawdź dane"}
      </Button>
      <div>
        {state.errors && !pending && (
          <div role="alert" className="border-destructive text-destructive rounded-md border p-4">
            <ul className="list-inside list-disc text-sm">
              {state.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        )}
        {state.ok && !pending && (
          <p role="status" className="rounded-md border p-4 text-sm">
            Dane są poprawne. Zapisywanie zleceń jeszcze nie działa, więc nic nie zostało zapisane.
          </p>
        )}
      </div>
    </form>
  );
}

"use client";

import { cn } from "cn";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { updateDevice, type DeviceResult } from "./actions";
import type { DeviceRow } from "./describe";
import { describeDevice } from "./describe";
import { ACCESSORIES, DAMAGE, DATA_POLICIES, FIELD_LABELS, FIELDS, LOCKABLE } from "./options";

const label = "block text-sm font-medium";

function Answer({
  name,
  value,
  children,
}: {
  name: string;
  value: boolean | null;
  children: string;
}) {
  return (
    <label className={label}>
      {children}
      <select
        className={field}
        name={name}
        defaultValue={value === null ? "" : value ? "yes" : "no"}
      >
        <option value="">Nie sprawdzono</option>
        <option value="yes">Tak</option>
        <option value="no">Nie</option>
      </select>
    </label>
  );
}

function Choices({
  legend,
  name,
  options,
  chosen,
  other,
}: {
  legend: string;
  name: string;
  options: { code: string; label: string }[];
  chosen: string[];
  other: string | null;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-x-4">
        {options.map((option) => (
          <label key={option.code} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name={name}
              value={option.code}
              defaultChecked={chosen.includes(option.code)}
            />
            {option.label}
          </label>
        ))}
      </div>
      <label className={label}>
        Inne ({legend.toLowerCase()})
        <input
          className={field}
          name={`${name}_other`}
          maxLength={500}
          defaultValue={other ?? ""}
        />
      </label>
    </fieldset>
  );
}

/** Sekcja „Urządzenie”: odczyt z przyciskiem „Edytuj”; zmiany trafiają do audytu. */
export function DeviceEditor({
  orderId,
  device,
  editable,
}: {
  orderId: string;
  device: DeviceRow;
  /** Zlecenie usunięte jest zamrożone. */
  editable: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [state, run, pending] = useActionState(async (previous: DeviceResult, data: FormData) => {
    const result = await updateDevice(orderId, previous, data);
    if (result.saved) setEditing(false);
    return result;
  }, {} as DeviceResult);
  // `onSubmit` zamiast `action`, żeby błąd nie czyścił pól.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => run(data));
  };

  if (!editing) {
    return (
      <>
        <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-3 gap-y-1">
          {describeDevice(device).map(([name, value], index) => (
            <div key={`${name}-${index}`} className="contents">
              <dt className="text-muted-foreground break-words">{name}</dt>
              <dd className="break-words whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
        </dl>
        {editable && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            aria-label="Edytuj urządzenie"
            onClick={() => setEditing(true)}
          >
            Edytuj
          </Button>
        )}
      </>
    );
  }

  return (
    <form onSubmit={submit} method="post" className="space-y-3" aria-label="Edycja urządzenia">
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS[device.type].map((name) => (
          <label key={name} className={label}>
            {device.type === "smartphone" && name === "serial_number"
              ? "Numer seryjny lub IMEI"
              : FIELD_LABELS[name]}
            <input
              className={field}
              name={name}
              maxLength={200}
              defaultValue={device[name] ?? ""}
            />
          </label>
        ))}
        <label className={label}>
          Co z danymi
          <select className={field} name="data_policy" defaultValue={device.data_policy}>
            {DATA_POLICIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Choices
        legend="Uszkodzenia"
        name="damage"
        options={DAMAGE[device.type]}
        chosen={device.damage}
        other={device.damage_other}
      />
      <Choices
        legend="Akcesoria"
        name="accessories"
        options={ACCESSORIES[device.type]}
        chosen={device.accessories}
        other={device.accessories_other}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Answer name="powers_on" value={device.powers_on}>
          Czy się uruchamia?
        </Answer>
        {LOCKABLE.includes(device.type) && (
          <>
            <Answer name="has_access_lock" value={device.has_access_lock}>
              Czy ma blokadę dostępu?
            </Answer>
            <Answer name="access_data_provided" value={device.access_data_provided}>
              Czy klient przekazał dane dostępowe?
            </Answer>
          </>
        )}
      </div>
      <label className={label}>
        Stan wizualny
        <input
          className={field}
          name="visual_condition"
          maxLength={1000}
          defaultValue={device.visual_condition ?? ""}
        />
      </label>
      <label className={label}>
        Uwagi
        <textarea
          className={cn(field, "py-2")}
          name="notes"
          rows={2}
          maxLength={2000}
          defaultValue={device.notes ?? ""}
        />
      </label>
      <p className="text-muted-foreground text-sm">
        Nie wpisuj haseł, PIN-ów ani kodów blokady. Dokument pokazuje dane z chwili wystawienia; po
        poprawce wystaw nową wersję.
      </p>
      {!pending && state.error && (
        <p role="alert" className="text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          Zapisz urządzenie
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setEditing(false)}
        >
          Anuluj
        </Button>
      </div>
    </form>
  );
}

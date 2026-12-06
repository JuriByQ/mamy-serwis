import { cn } from "cn";
import { useState } from "react";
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
import { MORE_FIELDS } from "./steps";
import { Toggle } from "./toggles";

const label = "block text-sm font-medium";
const group = "bg-card space-y-3 rounded-xl border p-4";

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

function Choices({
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
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Toggle
            key={option.code}
            type="checkbox"
            name={name}
            value={option.code}
            label={option.label}
          />
        ))}
      </div>
      <label className={label}>
        Inne
        <input className={field} name={`${name}_other`} maxLength={500} />
      </label>
    </fieldset>
  );
}

/** Krok 2. Zmiana typu zeruje uszkodzenia i akcesoria (klucz z typem), jak dotąd. */
export function StepDevice({
  type,
  onType,
  fields,
}: {
  type: DeviceType | "";
  onType: (type: DeviceType) => void;
  /** Pola z błędem po sprawdzeniu; te spod „Więcej” otwierają sekcję. */
  fields: string[];
}) {
  const [opened, setOpened] = useState(false);
  const forced = fields.some((name) => (MORE_FIELDS as readonly string[]).includes(name));

  return (
    <div className="space-y-4">
      <fieldset className={group} role="radiogroup" aria-label="Typ urządzenia">
        <legend className="px-1 font-semibold">Typ urządzenia</legend>
        <div className="flex flex-wrap gap-2">
          {DEVICE_TYPES.map((item) => (
            <Toggle
              key={item.value}
              type="radio"
              name="type"
              value={item.value}
              label={item.label}
              checked={type === item.value}
              onChange={() => onType(item.value)}
            />
          ))}
        </div>
      </fieldset>

      {type && (
        <>
          <fieldset className={group}>
            <legend className="px-1 font-semibold">Urządzenie</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS[type].map((name) => (
                <label key={`${type}-${name}`} className={label}>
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
            </div>
            <p className="text-muted-foreground text-sm">
              Nie wpisuj tu haseł, PIN-ów ani kodów blokady.
            </p>
          </fieldset>

          <Choices
            key={`damage-${type}`}
            legend="Uszkodzenia przy przyjęciu"
            name="damage"
            options={DAMAGE[type]}
          />
          <Choices
            key={`accessories-${type}`}
            legend="Akcesoria"
            name="accessories"
            options={ACCESSORIES[type]}
          />

          <details
            aria-label="Więcej"
            open={opened || forced}
            onToggle={(event) => setOpened(event.currentTarget.open)}
            className={cn(group, "group")}
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold">
              <span aria-hidden className="text-muted-foreground group-open:rotate-90">
                ▸
              </span>
              Więcej: uruchamianie, blokada, stan wizualny, uwagi
            </summary>
            <div className="space-y-3 pt-2">
              <div className="grid gap-3 sm:grid-cols-2">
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
            </div>
          </details>
        </>
      )}
    </div>
  );
}

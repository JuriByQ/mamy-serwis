"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { customerLabel } from "@/modules/customers/display-name";
import { findCustomers, type CustomerChoice } from "./actions";

type Props = {
  mode: "existing" | "new";
  onMode: (mode: "existing" | "new") => void;
  picked: CustomerChoice | null;
  onPick: (customer: CustomerChoice) => void;
};

const label = "block text-sm font-medium";
const choice = "flex min-h-11 items-center gap-2 text-sm";

export function CustomerPicker({ mode, onMode, picked, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<CustomerChoice[] | null>(null);
  const [searching, startSearch] = useTransition();

  const search = () => startSearch(async () => setFound(await findCustomers(query)));
  // Wybrany klient zostaje na liście także po nowym wyszukiwaniu.
  const options = [
    ...(picked ? [picked] : []),
    ...(found ?? []).filter((c) => c.id !== picked?.id),
  ];

  return (
    <fieldset className="space-y-3 rounded-md border p-4">
      <legend className="px-1 font-semibold">Klient</legend>
      <div className="flex flex-wrap gap-6">
        {(
          [
            ["existing", "Istniejący klient"],
            ["new", "Nowy klient"],
          ] as const
        ).map(([value, text]) => (
          <label key={value} className={choice}>
            <input
              type="radio"
              className="size-5"
              name="customer_mode"
              value={value}
              checked={mode === value}
              onChange={() => onMode(value)}
            />
            {text}
          </label>
        ))}
      </div>

      {mode === "existing" ? (
        <>
          <div className="flex items-end gap-2">
            <label className={`${label} grow`}>
              Szukaj klienta
              <input
                className={field}
                type="search"
                placeholder="nazwisko, imię, e-mail lub telefon"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  search();
                }}
              />
            </label>
            <Button type="button" variant="outline" className="min-h-11" onClick={search}>
              {searching ? "Szukanie…" : "Szukaj klienta"}
            </Button>
          </div>
          {found?.length === 0 && !searching && (
            <p className="text-muted-foreground text-sm">Nikogo nie znaleziono.</p>
          )}
          {options.map((customer) => (
            <label key={customer.id} className={choice}>
              <input
                type="radio"
                className="size-5"
                name="customer_id"
                value={customer.id}
                checked={picked?.id === customer.id}
                onChange={() => onPick(customer)}
              />
              {customerLabel(customer)}
            </label>
          ))}
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <p className="text-muted-foreground text-sm sm:col-span-2">
            Wystarczy jedno z pól: imię, nazwisko, telefon lub e-mail.
          </p>
          <label className={label}>
            Imię
            <input className={field} name="customer_first_name" maxLength={100} />
          </label>
          <label className={label}>
            Nazwisko
            <input className={field} name="customer_last_name" maxLength={100} />
          </label>
          <label className={label}>
            Telefon
            <input className={field} name="customer_phone" type="tel" maxLength={30} />
          </label>
          <label className={label}>
            E-mail
            <input className={field} name="customer_email" type="email" maxLength={200} />
          </label>
        </div>
      )}
    </fieldset>
  );
}

"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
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
const PAUSE = 300;

export function CustomerPicker({ mode, onMode, picked, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<CustomerChoice[] | null>(null);
  const [searching, setSearching] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Numer ostatniego zapytania: spóźniona odpowiedź starszego nie nadpisze nowszego.
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function search(text: string) {
    clearTimeout(timer.current);
    const id = ++latest.current;
    if (!text.trim()) {
      setFound(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    findCustomers(text)
      .catch(() => [])
      .then((result) => {
        if (id !== latest.current) return;
        setFound(result);
        setSearching(false);
      });
  }

  function change(text: string) {
    setQuery(text);
    clearTimeout(timer.current);
    latest.current += 1;
    timer.current = setTimeout(() => search(text), PAUSE);
  }

  // Wybrany klient zostaje na liście także po nowym wyszukiwaniu.
  const options = [
    ...(picked ? [picked] : []),
    ...(found ?? []).filter((c) => c.id !== picked?.id),
  ];

  return (
    <div className="space-y-3">
      <input type="hidden" name="customer_mode" value={mode} />
      {mode === "existing" ? (
        <>
          <label className={label}>
            Telefon, nazwisko lub e-mail
            <input
              className={field}
              type="search"
              placeholder="zacznij pisać, wyniki pojawią się same"
              value={query}
              onChange={(event) => change(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                search(query);
              }}
            />
          </label>
          <p role="status" className="text-muted-foreground text-sm">
            {searching ? "Szukanie…" : found?.length === 0 ? "Nikogo nie znaleziono." : ""}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((customer) => (
              <label
                key={customer.id}
                className={cn(
                  "bg-card has-[:focus-visible]:ring-ring/50 relative flex min-h-11 cursor-pointer flex-col rounded-xl border p-3 text-sm has-[:focus-visible]:ring-3",
                  picked?.id === customer.id && "border-primary bg-tone-blue",
                )}
              >
                <input
                  type="radio"
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                  name="customer_id"
                  value={customer.id}
                  checked={picked?.id === customer.id}
                  onChange={() => onPick(customer)}
                />
                <span className="font-medium break-words">{customerLabel(customer)}</span>
                <span className="text-muted-foreground flex justify-between gap-2">
                  <span>zleceń: {customer.orders ?? 0}</span>
                  {picked?.id === customer.id && (
                    <span className="text-primary font-semibold">Wybrany</span>
                  )}
                </span>
              </label>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onMode("new")}
          >
            + Nowy klient
          </Button>
        </>
      ) : (
        <>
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
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onMode("existing")}
          >
            Wróć do wyszukiwania
          </Button>
        </>
      )}
    </div>
  );
}

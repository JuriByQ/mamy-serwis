"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import type { CustomerState, CustomerValues } from "./actions";
import { customerLabel } from "./display-name";

type Props = {
  action: (previous: CustomerState, formData: FormData) => Promise<CustomerState>;
  initial: CustomerValues;
};

export function CustomerForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, { values: initial });
  const { values } = state;

  return (
    <form action={formAction} className="mt-6 max-w-xl space-y-4" noValidate>
      <p className="text-muted-foreground text-sm">
        Wystarczy jedno z pól: imię, nazwisko, telefon lub e-mail.
      </p>
      <label className="block text-sm font-medium">
        Imię
        <input className={field} name="first_name" defaultValue={values.first_name} />
      </label>
      <label className="block text-sm font-medium">
        Nazwisko
        <input className={field} name="last_name" defaultValue={values.last_name} />
      </label>
      <label className="block text-sm font-medium">
        Telefon
        <input className={field} name="phone" type="tel" defaultValue={values.phone} />
      </label>
      <label className="block text-sm font-medium">
        E-mail
        <input className={field} name="email" type="email" defaultValue={values.email} />
      </label>
      <label className="block text-sm font-medium">
        Uwagi
        <textarea
          className={`${field} py-2`}
          name="notes"
          rows={3}
          defaultValue={values.notes}
          aria-describedby="notes-hint"
        />
      </label>
      <p id="notes-hint" className="text-muted-foreground text-sm">
        Nie wpisuj tu haseł, PIN-ów ani kodów blokady.
      </p>
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      {state.saved && !pending && (
        <p role="status" className="text-sm">
          Zapisano.
        </p>
      )}
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? "Zapisywanie…" : "Zapisz klienta"}
      </Button>
      {/* Pod głównym przyciskiem, żeby Enter w polu nie potwierdzał duplikatu. */}
      {state.duplicates && (
        <div role="alert" className="border-destructive space-y-2 rounded-md border p-4 text-sm">
          <p className="font-medium">Ten numer jest już w bazie. Wybierz istniejącą osobę:</p>
          <ul className="space-y-1">
            {state.duplicates.map((customer) => (
              <li key={customer.id}>
                <Link className="underline" href={`/klienci/${customer.id}`}>
                  {customerLabel(customer)}
                </Link>
              </li>
            ))}
          </ul>
          <Button
            type="submit"
            variant="outline"
            name="confirm_phone"
            value={state.duplicatePhone}
            disabled={pending}
            className="min-h-11"
          >
            Dodaj jako inną osobę
          </Button>
        </div>
      )}
    </form>
  );
}

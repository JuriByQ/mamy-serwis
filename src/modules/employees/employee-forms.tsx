"use client";

import { cn } from "cn";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { addEmployee, linkEmployeeAccount, updateEmployee } from "./actions";
import type { Employee } from "./queries";

function Alert({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="text-destructive w-full text-sm">
      {error}
    </p>
  ) : null;
}

export function AddEmployeeForm() {
  const [state, action, pending] = useActionState(addEmployee, { name: "" });

  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-2">
      <label className="grow text-sm font-medium">
        Nowy pracownik
        <input className={field} name="name" defaultValue={state.name} maxLength={60} />
      </label>
      <Button type="submit" disabled={pending} className="min-h-11">
        Dodaj pracownika
      </Button>
      <Alert error={state.error} />
    </form>
  );
}

export function EmployeeRow({ employee, hasAccount }: { employee: Employee; hasAccount: boolean }) {
  const [state, action, pending] = useActionState(updateEmployee.bind(null, employee.id), {
    name: employee.name,
  });

  const [account, accountAction, accountPending] = useActionState(
    linkEmployeeAccount.bind(null, employee.id),
    {},
  );

  return (
    <li className="px-4 py-3">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input
          className={cn(field, "mt-0 min-w-40 flex-1")}
          name="name"
          aria-label={`Nazwa: ${employee.name}`}
          defaultValue={state.name}
          maxLength={60}
        />
        {/* Pierwszy przycisk: Enter w polu zapisuje nazwę. */}
        <Button type="submit" variant="outline" disabled={pending} className="min-h-11">
          Zmień nazwę
        </Button>
        <Button
          type="submit"
          variant="ghost"
          name="set_active"
          value={String(!employee.is_active)}
          disabled={pending}
          className="min-h-11"
        >
          {employee.is_active ? "Dezaktywuj" : "Aktywuj"}
        </Button>
        {!employee.is_active && <span className="text-muted-foreground text-sm">nieaktywny</span>}
        <Alert error={state.error} />
      </form>
      <form action={accountAction} className="mt-2 flex flex-wrap items-end gap-2">
        <label className="grow text-sm">
          Konto (e-mail){hasAccount ? ": powiązane" : ""}
          <input
            className={cn(field, "mt-1 min-w-40")}
            name="email"
            type="email"
            autoComplete="off"
            placeholder={hasAccount ? "Zostaw puste, by odłączyć konto" : "adres konta"}
          />
        </label>
        <Button type="submit" variant="outline" disabled={accountPending} className="min-h-11">
          {hasAccount ? "Zmień lub odłącz konto" : "Powiąż konto"}
        </Button>
        {account.done && (
          <p role="status" className="text-sm">
            {account.done}
          </p>
        )}
        <Alert error={account.error} />
      </form>
    </li>
  );
}

"use client";

import { cn } from "cn";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import {
  addEmployee,
  assignEmployeeAccount,
  unlinkEmployeeAccount,
  updateEmployee,
} from "./actions";
import type { Account, Employee } from "./queries";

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

const ROLE_LABEL = (role: string | null) =>
  role === "admin" ? "administrator" : role === "employee" ? "pracownik" : "czeka na zatwierdzenie";

export function EmployeeRow({
  employee,
  linked,
  available,
}: {
  employee: Employee;
  /** Konto powiązane z profilem; `undefined`, gdy brak konta albo lista kont jest niedostępna. */
  linked: Account | undefined;
  /** Konta do wyboru; `null`, gdy lista kont jest niedostępna. */
  available: Account[] | null;
}) {
  const [state, action, pending] = useActionState(updateEmployee.bind(null, employee.id), {
    name: employee.name,
  });

  const [assigned, assignAction, assignPending] = useActionState(
    assignEmployeeAccount.bind(null, employee.id),
    {},
  );
  const [unlinked, unlinkAction, unlinkPending] = useActionState(
    unlinkEmployeeAccount.bind(null, employee.id),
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
      {linked ? (
        <form action={unlinkAction} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span>
            Konto: {linked.email} ({ROLE_LABEL(linked.role)})
          </span>
          <Button type="submit" variant="outline" disabled={unlinkPending} className="min-h-11">
            Odłącz konto
          </Button>
          {unlinked.done && <p role="status">{unlinked.done}</p>}
          <Alert error={unlinked.error} />
        </form>
      ) : available === null ? (
        <p className="text-muted-foreground mt-2 text-sm">Lista kont jest chwilowo niedostępna.</p>
      ) : (
        <form action={assignAction} className="mt-2 flex flex-wrap items-end gap-2">
          <label className="grow text-sm">
            Konto do powiązania
            <select className={cn(field, "mt-1 min-w-40")} name="user" defaultValue="">
              <option value="">Wybierz konto…</option>
              {available.map((account) => (
                <option key={account.user_id} value={account.user_id}>
                  {account.email} ({ROLE_LABEL(account.role)})
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="outline" disabled={assignPending} className="min-h-11">
            Zatwierdź i powiąż
          </Button>
          {available.length === 0 && (
            <p className="text-muted-foreground w-full text-sm">
              Brak kont do powiązania. Konto musi najpierw się zarejestrować i potwierdzić adres
              e-mail.
            </p>
          )}
          {assigned.done && (
            <p role="status" className="text-sm">
              {assigned.done}
            </p>
          )}
          <Alert error={assigned.error} />
        </form>
      )}
    </li>
  );
}

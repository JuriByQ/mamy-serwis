"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { setTechnician, type FormResult } from "./actions";

const label = "block text-sm font-medium";
const box = "space-y-3 rounded-md border p-4";

function useForm(action: (previous: FormResult, data: FormData) => Promise<FormResult>) {
  const [state, run, pending] = useActionState(action, {} as FormResult);
  // `onSubmit` zamiast `action`, żeby błąd nie czyścił pól.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => run(data));
  };
  return { state, submit, pending };
}

function Message({
  state,
  pending,
  saved,
}: {
  state: FormResult;
  pending: boolean;
  saved: string;
}) {
  if (pending) return null;
  if (state.error) {
    return (
      <p role="alert" className="text-destructive text-sm">
        {state.error}
      </p>
    );
  }
  return state.saved ? <p className="text-sm">{saved}</p> : null;
}

export function TechnicianForm({
  orderId,
  current,
  employees,
}: {
  orderId: string;
  current: string;
  employees: { id: string; name: string }[];
}) {
  const { state, submit, pending } = useForm(setTechnician.bind(null, orderId));
  const [value, setValue] = useState(current);

  return (
    <section className={box} aria-label="Technik">
      <form onSubmit={submit} method="post" className="space-y-3">
        <label className={label}>
          Zmień technika
          <select
            className={field}
            name="technician"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          >
            <option value="">Nieprzypisany</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" disabled={pending} className="min-h-11">
          Zapisz technika
        </Button>
        <Message state={state} pending={pending} saved="Technik zapisany." />
      </form>
    </section>
  );
}

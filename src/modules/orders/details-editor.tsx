"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { updateOrderDetails, type FormResult } from "./actions";
import { formatDay, PRIORITIES, priorityLabel, type Priority } from "./status";

/** Termin i priorytet w panelu bocznym: odczyt z przyciskiem „Edytuj”, dopóki zlecenie jest otwarte. */
export function DetailsEditor({
  orderId,
  priority,
  dueDate,
  editable,
}: {
  orderId: string;
  priority: Priority;
  dueDate: string | null;
  editable: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [state, run, pending] = useActionState(async (previous: FormResult, data: FormData) => {
    const result = await updateOrderDetails(orderId, previous, data);
    if (result.saved) setEditing(false);
    return result;
  }, {} as FormResult);
  // `onSubmit` zamiast `action`, żeby błąd nie czyścił pól.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => run(data));
  };

  if (!editing) {
    return (
      <>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm [&_dd]:text-right [&_dd]:font-medium">
          <dt className="text-muted-foreground">Termin</dt>
          <dd>{dueDate ? formatDay(dueDate) : "bez terminu"}</dd>
          <dt className="text-muted-foreground">Priorytet</dt>
          <dd>{priorityLabel(priority)}</dd>
        </dl>
        {editable && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            aria-label="Edytuj termin i priorytet"
            onClick={() => setEditing(true)}
          >
            Edytuj
          </Button>
        )}
      </>
    );
  }

  return (
    <form
      onSubmit={submit}
      method="post"
      className="space-y-3"
      aria-label="Edycja terminu i priorytetu"
    >
      <label className="block text-sm font-medium">
        Termin
        <input className={field} type="date" name="due_date" defaultValue={dueDate ?? ""} />
      </label>
      <label className="block text-sm font-medium">
        Priorytet
        <select className={field} name="priority" defaultValue={priority}>
          {PRIORITIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      {!pending && state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          Zapisz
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

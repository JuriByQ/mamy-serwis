"use client";

import { cn } from "cn";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { priorityLabel } from "@/modules/orders/status";
import { setSlaLimit, type LimitResult } from "./actions";
import { limitLabel, type SlaLimit } from "./sla";

function LimitRow({ limit, editable }: { limit: SlaLimit; editable: boolean }) {
  const label = priorityLabel(limit.priority);
  const [state, run, pending] = useActionState(
    (previous: LimitResult, data: FormData) => setSlaLimit(previous, data),
    {} as LimitResult,
  );
  if (!editable) {
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
        <span className="font-medium">{label}</span>
        <span>{limitLabel(limit.limit_hours)}</span>
      </li>
    );
  }
  return (
    <li className="px-4 py-3">
      <form
        action={run}
        aria-label={`Limit SLA: ${label}`}
        className="flex flex-wrap items-end gap-3"
      >
        <input type="hidden" name="priority" value={limit.priority} />
        <label className="block min-w-40 flex-1 text-sm font-medium">
          {label} (godziny)
          <input
            name="hours"
            type="number"
            inputMode="numeric"
            min={1}
            max={8760}
            defaultValue={limit.limit_hours ?? ""}
            placeholder="nie ustalono"
            className={cn(field)}
          />
        </label>
        <Button type="submit" variant="outline" disabled={pending} className="min-h-11">
          Zapisz limit
        </Button>
        {!pending && state.error && (
          <p role="alert" className="text-destructive w-full text-sm">
            {state.error}
          </p>
        )}
        {!pending && state.saved && (
          <p role="status" className="w-full text-sm">
            Limit zapisany.
          </p>
        )}
      </form>
    </li>
  );
}

/** Pracownik widzi limity, zmienia je tylko admin. Brak wartości oznacza brak przekroczeń. */
export function SlaSettings({ limits, editable }: { limits: SlaLimit[]; editable: boolean }) {
  return (
    <ul aria-labelledby="sla" className="mt-4 bg-card divide-y rounded-xl border">
      {limits.map((limit) => (
        <LimitRow key={limit.priority} limit={limit} editable={editable} />
      ))}
    </ul>
  );
}

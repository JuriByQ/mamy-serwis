"use client";

import { cn } from "cn";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { TemplatePicker } from "@/modules/templates/template-picker";
import { addReport, type FormResult } from "./actions";
import { RESULTS, TEXTS, type Report } from "./results";

const label = "block text-sm font-medium";

export function ReportForm({
  orderId,
  employees,
  technician,
  latest,
  correct = false,
}: {
  orderId: string;
  employees: { id: string; name: string }[];
  /** Przypisany technik jako podpowiedź. */
  technician: string;
  latest: Report | undefined;
  /** Formularz otwarty przyciskiem „Popraw”. */
  correct?: boolean;
}) {
  const [state, run, pending] = useActionState(addReport.bind(null, orderId), {} as FormResult);
  // Pamiętamy, który raport poprawiamy: po zapisie pole samo się odznacza.
  const [corrected, setCorrected] = useState(correct && latest ? latest.id : "");
  const source = latest && corrected === latest.id ? latest : undefined;

  // `onSubmit` zamiast `action`, żeby błąd nie czyścił pól.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => run(data));
  }

  return (
    <section className="space-y-3 rounded-md border p-4" aria-labelledby="report-heading">
      <h2 id="report-heading" className="font-semibold">
        Nowy raport
      </h2>
      <form onSubmit={submit} method="post" className="space-y-3">
        {latest && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-5"
              name="corrects_id"
              value={latest.id}
              checked={Boolean(source)}
              onChange={(event) => setCorrected(event.target.checked ? latest.id : "")}
            />
            To korekta ostatniego raportu
          </label>
        )}
        {/* Nowy klucz czyści pola po zapisie i wypełnia je przy korekcie. */}
        <div key={`${latest?.id}-${Boolean(source)}`} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              Technik
              <select className={field} name="employee_id" defaultValue={technician}>
                <option value="">Wybierz…</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              Wynik
              <select className={field} name="result" defaultValue={source?.result ?? ""}>
                <option value="">Wybierz…</option>
                {Object.entries(RESULTS).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {TEXTS.map(([name, text]) => (
            <div key={name}>
              <label className={label}>
                {text}
                <textarea
                  className={cn(field, "py-2")}
                  name={name}
                  rows={2}
                  maxLength={4000}
                  defaultValue={source?.[name] ?? ""}
                />
              </label>
              <TemplatePicker name={name} categories={["diagnostics", "recommendations"]} />
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-sm">
          Wystarczą technik i wynik. Zapisanego raportu nie można zmienić; poprawka to nowy wpis.
          Nie wpisuj haseł ani PIN-ów.
        </p>
        <Button type="submit" disabled={pending} className="min-h-11">
          Zapisz raport
        </Button>
        {!pending && state.error && (
          <p role="alert" className="text-destructive text-sm">
            {state.error}
          </p>
        )}
        {!pending && state.saved && <p className="text-sm">Raport zapisany.</p>}
      </form>
    </section>
  );
}

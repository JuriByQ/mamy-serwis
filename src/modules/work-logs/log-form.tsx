"use client";

import { cn } from "cn";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { formatMoment } from "@/modules/documents/describe";
import { TemplatePicker } from "@/modules/templates/template-picker";
import { addWorkLog, type FormResult } from "./actions";
import { ACTIVITIES, currentLogs, type WorkLog } from "./activities";

const label = "block text-sm font-medium";

export function WorkLogForm({
  orderId,
  employees,
  technician,
  logs,
  corrects = "",
}: {
  orderId: string;
  employees: { id: string; name: string }[];
  /** Przypisany technik jako podpowiedź. */
  technician: string;
  logs: WorkLog[];
  /** Wpis wybrany przyciskiem „Popraw”; obcy lub już poprawiony daje nowy wpis. */
  corrects?: string;
}) {
  const [state, run, pending] = useActionState(addWorkLog.bind(null, orderId), {} as FormResult);
  // Po zapisie poprawiony wpis znika z listy, więc wybór sam wraca na nowy wpis.
  const [corrected, setCorrected] = useState(corrects);
  const current = currentLogs(logs);
  const source = current.find((log) => log.id === corrected);

  // `onSubmit` zamiast `action`, żeby błąd nie czyścił pól.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => run(data));
  }

  return (
    <section className="space-y-3 rounded-md border p-4" aria-labelledby="log-heading">
      <h2 id="log-heading" className="font-semibold">
        Nowy wpis
      </h2>
      <form onSubmit={submit} method="post" className="space-y-3">
        {current.length > 0 && (
          <label className={label}>
            Rodzaj wpisu
            <select
              className={field}
              name="corrects_id"
              value={source?.id ?? ""}
              onChange={(event) => setCorrected(event.target.value)}
            >
              <option value="">Nowy, bez korekty</option>
              {current.map((log) => (
                <option key={log.id} value={log.id}>
                  Korekta: {ACTIVITIES[log.activity]}, {formatMoment(log.created_at)}
                </option>
              ))}
            </select>
          </label>
        )}
        {/* Nowy klucz czyści pola po zapisie i wypełnia je przy korekcie. */}
        <div key={`${logs.length}-${source?.id}`} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={label}>
              Pracownik
              <select
                className={field}
                name="employee_id"
                defaultValue={
                  employees.find((employee) => employee.name === source?.employees.name)?.id ??
                  technician
                }
              >
                <option value="">Wybierz…</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              Czynność
              <select className={field} name="activity" defaultValue={source?.activity ?? ""}>
                <option value="">Wybierz…</option>
                {Object.entries(ACTIVITIES).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              Czas w minutach (opcjonalnie)
              <input
                className={field}
                name="minutes"
                inputMode="numeric"
                maxLength={6}
                defaultValue={source?.minutes ?? ""}
              />
            </label>
          </div>
          <label className={label}>
            Uzasadnienie czasu (przy czasie wpisanym ręcznie albo zmienionym w korekcie)
            <input className={field} name="time_reason" maxLength={500} />
          </label>
          <label className={label}>
            Notatka
            <textarea
              className={cn(field, "py-2")}
              name="description"
              rows={3}
              maxLength={4000}
              defaultValue={source?.description ?? ""}
            />
          </label>
          <TemplatePicker
            name="description"
            categories={["service_actions", "internal_notes", "recommendations"]}
          />
        </div>
        <p className="text-muted-foreground text-sm">
          Zapisanego wpisu nie można zmienić; poprawka to nowy wpis, możliwy do zamknięcia zlecenia.
          Czas można też zmierzyć stoperem, wtedy uzasadnienie nie jest potrzebne. Notatkę można
          później wydrukować klientowi. Nie wpisuj haseł ani PIN-ów.
        </p>
        <Button type="submit" disabled={pending} className="min-h-11">
          Zapisz wpis
        </Button>
        {!pending && state.error && (
          <p role="alert" className="text-destructive text-sm">
            {state.error}
          </p>
        )}
        {!pending && state.saved && <p className="text-sm">Wpis zapisany.</p>}
      </form>
    </section>
  );
}

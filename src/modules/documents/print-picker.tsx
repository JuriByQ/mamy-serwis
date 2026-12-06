"use client";

import { useState } from "react";
import type { Report } from "@/modules/diagnostics/results";
import {
  ACTIVITIES,
  currentLogs,
  formatMinutes,
  type WorkLog,
} from "@/modules/work-logs/activities";
import type { PrintChoice } from "./print";

const check = "flex min-h-11 items-center gap-2 text-sm";

function Step({ log, chosen }: { log: WorkLog; chosen?: PrintChoice["steps"][number] }) {
  const [included, setIncluded] = useState(Boolean(chosen));
  const title = `${ACTIVITIES[log.activity]}${
    log.minutes === null ? "" : ` · ${formatMinutes(log.minutes)}`
  }`;
  return (
    <li className="px-3 py-2" aria-label={title} role="group">
      <p className="text-sm font-medium">{title}</p>
      <p className="text-muted-foreground line-clamp-2 text-sm break-words">{log.description}</p>
      <div className="flex flex-wrap gap-x-5">
        <label className={check}>
          <input
            type="checkbox"
            className="size-5"
            name="print_step"
            value={log.id}
            checked={included}
            onChange={(event) => setIncluded(event.target.checked)}
          />
          Krok
        </label>
        <label className={check}>
          <input
            type="checkbox"
            className="size-5"
            name="print_note"
            value={log.id}
            disabled={!included}
            defaultChecked={chosen?.note}
          />
          Notatka
        </label>
        <label className={check}>
          <input
            type="checkbox"
            className="size-5"
            name="print_time"
            value={log.id}
            disabled={!included || log.minutes === null}
            defaultChecked={chosen?.time}
          />
          Czas
        </label>
      </div>
    </li>
  );
}

export function PrintPicker({
  logs,
  report,
  previous,
}: {
  logs: WorkLog[];
  /** Ostatni raport diagnostyczny. */
  report: Report | undefined;
  /** Wybór z poprzedniej wersji dokumentu. */
  previous?: PrintChoice;
}) {
  const steps = currentLogs(logs);
  const texts = [
    ["findings", "Ustalenia", report?.findings],
    ["recommendations", "Rekomendacje", report?.recommendations],
  ] as const;
  const available = texts.filter(([, , value]) => value);
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Co trafi na wydruk</legend>
      <p className="text-muted-foreground text-sm">
        Tylko to, co zaznaczysz. Nazwiska techników przy krokach nie są drukowane.
      </p>
      {steps.length === 0 ? (
        <p className="text-muted-foreground text-sm">W dzienniku pracy nie ma wpisów.</p>
      ) : (
        <ul className="bg-card divide-y rounded-xl border">
          {steps.map((log) => (
            <Step
              key={log.id}
              log={log}
              chosen={previous?.steps.find((step) => step.id === log.id)}
            />
          ))}
        </ul>
      )}
      {report && available.length > 0 && (
        <div>
          <p className="text-sm">Z ostatniego raportu diagnostycznego</p>
          <input type="hidden" name="print_diagnostic" value={report.id} />
          {available.map(([name, text, value]) => (
            <label key={name} className={check}>
              <input
                type="checkbox"
                className="size-5 shrink-0"
                name={`print_${name}`}
                defaultChecked={previous?.diagnostic?.id === report.id && previous.diagnostic[name]}
              />
              <span className="break-words">
                {text}: <span className="text-muted-foreground">{value}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

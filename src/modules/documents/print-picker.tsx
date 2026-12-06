"use client";

import { useState } from "react";
import type { Report } from "@/modules/diagnostics/results";
import { publishedMessages, type CustomerMessage } from "@/modules/messages/messages";
import { activePoints, sameNote, type NotePoint } from "@/modules/notes/points";
import {
  ACTIVITIES,
  currentLogs,
  formatMinutes,
  type Activity,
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

/** Notatki czynności z podglądem tego, co trafi na wydruk (zaznaczenie = świadome oznaczenie jako informacja dla klienta). */
function Notes({ points, previous }: { points: NotePoint[]; previous?: PrintChoice }) {
  const activities = (Object.keys(ACTIVITIES) as Activity[])
    .map((activity) => ({ activity, list: activePoints(points, activity) }))
    .filter((item) => item.list.length > 0);
  const saved = (activity: Activity) => previous?.notes?.find((item) => item.activity === activity);
  const same = (activity: Activity, list: NotePoint[]) =>
    sameNote(
      saved(activity)?.points ?? [],
      list.map((point) => point.id),
    );
  const [selected, setSelected] = useState(
    () =>
      new Set(activities.filter((item) => same(item.activity, item.list)).map((i) => i.activity)),
  );
  if (activities.length === 0) return null;
  const toggle = (activity: Activity, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(activity);
      else next.delete(activity);
      return next;
    });
  const chosen = activities.filter((item) => selected.has(item.activity));

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <p className="text-sm">Notatki serwisu</p>
        {activities.map(({ activity, list }) => {
          const changed = saved(activity) && !same(activity, list);
          return (
            <div key={activity}>
              <label className={check}>
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  name="print_notes"
                  value={activity}
                  checked={selected.has(activity)}
                  onChange={(event) => toggle(activity, event.target.checked)}
                />
                <span className="break-words">
                  Notatka: {ACTIVITIES[activity]} ({list.length})
                </span>
              </label>
              {selected.has(activity) &&
                list.map((point) => (
                  <input
                    key={point.id}
                    type="hidden"
                    name={`print_points:${activity}`}
                    value={point.id}
                  />
                ))}
              {changed && (
                <p className="text-muted-foreground text-sm">
                  Notatka zmieniła się od poprzedniej wersji.
                </p>
              )}
            </div>
          );
        })}
        <p className="text-muted-foreground text-sm">
          Zaznaczona notatka trafia na wydruk jako informacja dla klienta.
        </p>
      </div>
      <div aria-label="Notatki na wydruku" role="group" className="bg-card rounded-xl border p-3">
        <p className="text-sm font-medium">Notatki na wydruku</p>
        {chosen.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nie wybrano żadnej notatki.</p>
        ) : (
          chosen.map(({ activity, list }) => (
            <div key={activity} className="mt-1 text-sm break-words">
              <p className="font-medium">{ACTIVITIES[activity]}</p>
              {list.map((point) => (
                <p key={point.id}>• {point.body}</p>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function PrintPicker({
  logs,
  points = [],
  messages = [],
  report,
  previous,
}: {
  logs: WorkLog[];
  /** Punkty notatek zlecenia. */
  points?: NotePoint[];
  /** Komunikaty dla klienta zlecenia; wybrać można tylko opublikowane. */
  messages?: CustomerMessage[];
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
        Tylko to, co zaznaczysz. Nazwiska techników przy krokach nie są drukowane. Uwagi wewnętrzne
        (urządzenia, kontroli i wydania), szkice i wycofane komunikaty nigdy nie trafiają na
        dokument dla klienta. Zapisany dokument sprawdzisz na kartce przed wydrukiem.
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
      <Notes points={points} previous={previous} />
      {publishedMessages(messages).length > 0 && (
        <div>
          <p className="text-sm">Komunikaty dla klienta</p>
          {publishedMessages(messages).map((message) => (
            <label key={message.id} className={check}>
              <input
                type="checkbox"
                className="size-5 shrink-0"
                name="print_messages"
                value={message.id}
                defaultChecked={previous?.messages?.includes(message.id)}
              />
              <span className="break-words">{message.body}</span>
            </label>
          ))}
        </div>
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

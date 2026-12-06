"use client";

import { cn } from "cn";
import { Pause, Play } from "lucide-react";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { NoteBox } from "@/modules/notes/note-box";
import { noteDraft, type NotePoint } from "@/modules/notes/points";
import type { OrderStatus } from "@/modules/orders/status";
import type { FormResult } from "./actions";
import { ACTIVITIES, type Activity } from "./activities";
import { defaultActivity, formatClock, measuredMinutes, stopwatchRows, type Timer } from "./timer";
import { discardTimer, finishTimer, pauseTimer, startTimer } from "./timer-actions";

const label = "block text-sm font-medium";

type Person = { id: string; name: string };
type Run = (action: () => Promise<FormResult>) => void;

/** Czas rośnie na ekranie; prawdę trzyma baza. Klucz zeruje licznik po zmianie danych. */
function Clock({ seconds, running, large }: { seconds: number; running: boolean; large: boolean }) {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const tick = setInterval(() => setExtra(Math.floor((Date.now() - start) / 1000)), 500);
    return () => clearInterval(tick);
  }, [running]);
  return (
    <span
      role="timer"
      className={cn("font-mono tabular-nums", large ? "text-[26px]" : "text-base")}
    >
      {formatClock(seconds + extra)}
    </span>
  );
}

function Finish({
  orderId,
  timer,
  employees,
  draft,
  pending,
  run,
}: {
  orderId: string;
  timer: Timer;
  employees: Person[];
  /** Punkty notatki tej czynności jako edytowalna wartość początkowa. */
  draft: string;
  pending: boolean;
  run: Run;
}) {
  const [discarding, setDiscarding] = useState(false);
  const measured = measuredMinutes(timer.seconds);
  const [minutes, setMinutes] = useState(String(measured));
  const changed = minutes.trim() !== String(measured);
  // `onSubmit` zamiast `action`, żeby błąd nie czyścił pól.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(() => finishTimer(orderId, timer.id, data));
  }
  return (
    <form onSubmit={submit} method="post" className="mt-2 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Kto pracował
          <select className={field} name="employee_id" defaultValue={timer.employee_id}>
            <option value="">Wybierz…</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Czas w minutach
          <input
            key={timer.seconds}
            className={field}
            name="minutes"
            inputMode="numeric"
            maxLength={6}
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </label>
      </div>
      {changed && (
        <label className={label}>
          Uzasadnienie zmiany czasu (wymagane)
          <input className={field} name="time_reason" maxLength={500} />
        </label>
      )}
      <label className={label}>
        Notatka
        <textarea
          className={cn(field, "py-2")}
          name="description"
          rows={draft ? 4 : 2}
          defaultValue={draft}
        />
      </label>
      <p className="text-muted-foreground text-sm">
        Czas możesz poprawić, np. po zapomnianej pauzie, ale zmiana wymaga uzasadnienia i zostaje w
        historii. Zapisanego wpisu nie można zmienić; poprawka to nowy wpis w dzienniku.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending} className="min-h-11">
          Zapisz do dziennika
        </Button>
        {discarding ? (
          <>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              disabled={pending}
              onClick={() => run(() => discardTimer(orderId, timer.id))}
            >
              Tak, odrzuć
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setDiscarding(false)}
            >
              Nie
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setDiscarding(true)}
          >
            Odrzuć pomiar
          </Button>
        )}
      </div>
    </form>
  );
}

function Step({
  orderId,
  activity,
  selected,
  timer,
  technician,
  owner,
  employees,
  notePoints,
  pending,
  run,
}: {
  orderId: string;
  activity: Activity;
  selected: boolean;
  timer: Timer | undefined;
  /** Technik, dla którego „Start” zaczyna pomiar. */
  technician: string;
  /** Imię technika tego wiersza; puste, gdy to wybrany technik. */
  owner: string;
  employees: Person[];
  notePoints: NotePoint[];
  pending: boolean;
  run: Run;
}) {
  // Pamiętamy, który pomiar kończymy: po zapisie formularz sam znika.
  const [finishing, setFinishing] = useState("");
  const name = ACTIVITIES[activity];
  const title = owner ? `${name}, ${owner}` : name;
  // Cudzych pomiarów (technik nieaktywny albo inny profil pracownika) nie obsługujemy.
  const mine = technician === "" || employees.some((employee) => employee.id === technician);
  return (
    <li role="group" aria-label={title} className="py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("text-sm font-medium", selected ? "sr-only" : "w-full")}>{title}</span>
        <Clock
          key={`${timer?.id}-${timer?.seconds}-${timer?.running}`}
          seconds={timer?.seconds ?? 0}
          running={timer?.running ?? false}
          large={selected}
        />
        <span className="flex-1" />
        {!mine ? null : timer?.running ? (
          <Button
            type="button"
            className="min-h-11 min-w-20"
            disabled={pending}
            onClick={() => run(() => pauseTimer(orderId, timer.id))}
          >
            <Pause aria-hidden="true" data-icon="inline-start" />
            Pauza
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 min-w-20"
            disabled={pending}
            onClick={() => {
              setFinishing("");
              // Wznowienie zachowuje technika rozpoczętego pomiaru.
              run(() => startTimer(orderId, activity, technician));
            }}
          >
            <Play aria-hidden="true" data-icon="inline-start" />
            {timer ? "Wznów" : "Start"}
          </Button>
        )}
        {mine && timer && finishing !== timer.id && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => {
              setFinishing(timer.id);
              if (timer.running) run(() => pauseTimer(orderId, timer.id));
            }}
          >
            Zakończ krok
          </Button>
        )}
      </div>
      {mine && timer && finishing === timer.id && !timer.running && (
        <Finish
          orderId={orderId}
          timer={timer}
          employees={employees}
          draft={noteDraft(notePoints, activity)}
          pending={pending}
          run={run}
        />
      )}
    </li>
  );
}

/** D25: czas kroku mierzony od „Start” do „Pauza”, dowolnie wiele razy. */
export function Stopwatch({
  orderId,
  status,
  timers,
  employees,
  notePoints,
  technician,
}: {
  orderId: string;
  status: OrderStatus;
  timers: Timer[];
  employees: Person[];
  notePoints: NotePoint[];
  /** Przypisany technik jako podpowiedź. */
  technician: string;
}) {
  const [chosen, setChosen] = useState(technician || (timers[0]?.employee_id ?? ""));
  const [selected, setSelected] = useState(() => defaultActivity(status, timers));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run: Run = (action) => start(async () => setError((await action()).error ?? ""));
  return (
    <section id="stoper" className="sd-card scroll-mt-4 space-y-3" aria-labelledby="timer-heading">
      <h2 id="timer-heading" className="text-muted-foreground text-[13px] font-semibold">
        Stoper
      </h2>
      <label className={label}>
        Technik
        <select
          className={field}
          value={chosen}
          onChange={(event) => setChosen(event.target.value)}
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
        <select
          className={field}
          value={selected}
          onChange={(event) => setSelected(event.target.value as Activity)}
        >
          {Object.entries(ACTIVITIES).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <ul className="divide-y">
        {stopwatchRows(timers, selected, chosen).map((row, index) => (
          <Step
            key={row.key}
            orderId={orderId}
            activity={row.activity}
            selected={index === 0}
            timer={row.timer}
            technician={row.employeeId}
            owner={
              row.employeeId === chosen
                ? ""
                : (employees.find((employee) => employee.id === row.employeeId)?.name ??
                  "inny technik")
            }
            employees={employees}
            notePoints={notePoints}
            pending={pending}
            run={run}
          />
        ))}
      </ul>
      <NoteBox orderId={orderId} activity={selected} points={notePoints} />
      <p className="text-muted-foreground text-sm">
        Stoper liczy także po zamknięciu strony. „Zakończ krok” zapisuje czas do dziennika pracy.
      </p>
      {!pending && error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </section>
  );
}

"use client";

import { cn } from "cn";
import { Pause, Play } from "lucide-react";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import type { FormResult } from "./actions";
import { ACTIVITIES, type Activity } from "./activities";
import { formatClock, measuredMinutes, type Timer } from "./timer";
import { discardTimer, finishTimer, pauseTimer, startTimer } from "./timer-actions";

const label = "block text-sm font-medium";

type Person = { id: string; name: string };
type Run = (action: () => Promise<FormResult>) => void;

/** Czas rośnie na ekranie; prawdę trzyma baza. Klucz zeruje licznik po zmianie danych. */
function Clock({ seconds, running }: { seconds: number; running: boolean }) {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const tick = setInterval(() => setExtra(Math.floor((Date.now() - start) / 1000)), 500);
    return () => clearInterval(tick);
  }, [running]);
  return (
    <span role="timer" className="font-mono text-base tabular-nums">
      {formatClock(seconds + extra)}
    </span>
  );
}

function Finish({
  orderId,
  timer,
  employees,
  pending,
  run,
}: {
  orderId: string;
  timer: Timer;
  employees: Person[];
  pending: boolean;
  run: Run;
}) {
  const [discarding, setDiscarding] = useState(false);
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
            defaultValue={measuredMinutes(timer.seconds)}
          />
        </label>
      </div>
      <label className={label}>
        Notatka
        <textarea className={cn(field, "py-2")} name="description" rows={2} maxLength={4000} />
      </label>
      <p className="text-muted-foreground text-sm">
        Czas możesz poprawić, np. po zapomnianej pauzie. Zapisanego wpisu nie można zmienić;
        poprawka to nowy wpis w dzienniku.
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
  timer,
  technician,
  employees,
  pending,
  run,
}: {
  orderId: string;
  activity: Activity;
  timer: Timer | undefined;
  technician: string;
  employees: Person[];
  pending: boolean;
  run: Run;
}) {
  // Pamiętamy, który pomiar kończymy: po zapisie formularz sam znika.
  const [finishing, setFinishing] = useState("");
  const name = ACTIVITIES[activity];
  return (
    <li role="group" aria-label={name} className="px-3 py-2">
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-40 flex-1 text-sm font-medium">{name}</span>
        <Clock
          key={`${timer?.id}-${timer?.seconds}-${timer?.running}`}
          seconds={timer?.seconds ?? 0}
          running={timer?.running ?? false}
        />
        {timer?.running ? (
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
              run(() => startTimer(orderId, activity, timer?.employee_id ?? technician));
            }}
          >
            <Play aria-hidden="true" data-icon="inline-start" />
            Play
          </Button>
        )}
        {timer && finishing !== timer.id && (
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
      {timer && finishing === timer.id && !timer.running && (
        <Finish orderId={orderId} timer={timer} employees={employees} pending={pending} run={run} />
      )}
    </li>
  );
}

/** D25: czas kroku mierzony od „Play” do „Pauza”, dowolnie wiele razy. */
export function Stopwatch({
  orderId,
  timers,
  employees,
  technician,
}: {
  orderId: string;
  timers: Timer[];
  employees: Person[];
  /** Przypisany technik jako podpowiedź. */
  technician: string;
}) {
  const [chosen, setChosen] = useState(technician || (timers[0]?.employee_id ?? ""));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run: Run = (action) => start(async () => setError((await action()).error ?? ""));
  return (
    <section className="space-y-3 rounded-md border p-4" aria-labelledby="timer-heading">
      <h2 id="timer-heading" className="font-semibold">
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
      <ul className="divide-y rounded-md border">
        {(Object.keys(ACTIVITIES) as Activity[]).map((activity) => (
          <Step
            key={activity}
            orderId={orderId}
            activity={activity}
            timer={timers.find((timer) => timer.activity === activity)}
            technician={chosen}
            employees={employees}
            pending={pending}
            run={run}
          />
        ))}
      </ul>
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

"use client";

import { cn } from "cn";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Details } from "@/components/details";
import { Button } from "@/components/ui/button";
import type { DeviceType } from "@/modules/devices/options";
import type { Service } from "@/modules/services/queries";
import { customerLabel } from "@/modules/customers/display-name";
import type { Employee } from "@/modules/employees/queries";
import { checkIntake, createOrder, type CheckState, type CustomerChoice } from "./actions";
import { CustomerPicker } from "./customer-picker";
import { PC_BUILD } from "./schema";
import { StepDevice } from "./step-device";
import { StepService } from "./step-service";
import { STEPS, type Step } from "./steps";

function Errors({ errors }: { errors: string[] }) {
  return (
    <div role="alert" className="border-destructive text-destructive rounded-md border p-4">
      <ul className="list-inside list-disc text-sm">
        {errors.map((error) => (
          <li key={error}>{error}</li>
        ))}
      </ul>
    </div>
  );
}

type Props = {
  services: Service[];
  employees: Employee[];
  idempotencyKey: string;
  customer: CustomerChoice | null;
};

export function IntakeForm({ services, employees, idempotencyKey, customer }: Props) {
  const [step, setStep] = useState<Step>(1);
  // Zapytanie, na które odpowiedź jest jeszcze aktualna; zmiana danych lub kroku je unieważnia.
  const asked = useRef(0);
  const [state, runCheck, checking] = useActionState(
    async (previous: CheckState, data: FormData) => {
      const ticket = asked.current;
      const result = await checkIntake(previous, data);
      if (ticket === asked.current) go(result.summary ? 4 : (result.step ?? 3));
      return result;
    },
    {},
  );
  const [saveState, save, saving] = useActionState(createOrder, {});
  const [type, setType] = useState<DeviceType | "">("");
  const [selected, setSelected] = useState<string[]>([]);
  const [picked, setPicked] = useState<CustomerChoice | null>(customer);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [answered, setAnswered] = useState<CheckState | null>(null);
  // Jeden klucz na otwarty formularz: ponowione wysłanie nie utworzy drugiego zlecenia.
  const [key] = useState(idempotencyKey);
  const form = useRef<HTMLFormElement>(null);
  const titles = useRef<(HTMLHeadingElement | null)[]>([]);
  const moved = useRef(false);

  const summary = step === 4 ? state.summary : undefined;
  const duplicates = state !== answered ? state.duplicates : undefined;

  function go(next: Step) {
    asked.current += 1;
    setStep((current) => {
      if (current === next) return current;
      // Wpis w historii pozwala „Wstecz” przeglądarki cofnąć o krok.
      window.history.pushState({ krok: next }, "");
      return next;
    });
  }

  useEffect(() => {
    // Wstecz i Dalej przeglądarki; do podsumowania nie wracamy bez nowego sprawdzenia.
    const back = (event: PopStateEvent) => {
      asked.current += 1;
      setStep(Math.min(Number(event.state?.krok) || 1, 3) as Step);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    // Czytnik i klawiatura zaczynają od nagłówka nowego kroku, nie od początku strony.
    if (moved.current) titles.current[step - 1]?.focus();
    moved.current = true;
  }, [step]);

  useEffect(() => {
    // Podsumowanie pojawia się po odpowiedzi serwera, już po zmianie kroku.
    if (summary) titles.current[3]?.focus();
  }, [summary]);

  function send(action: (data: FormData) => void, extra: Record<string, string> = {}) {
    const data = new FormData(form.current!);
    for (const [name, value] of Object.entries(extra)) data.set(name, value);
    startTransition(() => action(data));
  }

  // `onSubmit` zamiast `action`, żeby React nie czyścił pól po sprawdzeniu.
  // Enter w polu kroków 1–2 przechodzi dalej, w kroku 3 prosi o podsumowanie.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) go((step + 1) as Step);
    else if (step === 3) send(runCheck);
  }

  const title = (n: Step) => (
    <h2
      ref={(element) => {
        titles.current[n - 1] = element;
      }}
      tabIndex={-1}
      className="text-lg font-semibold outline-none"
    >
      {STEPS[n - 1]}
    </h2>
  );
  const offered = services.filter((service) => service.code !== PC_BUILD || type === "desktop");
  const building = type === "desktop" && selected.includes(PC_BUILD);

  return (
    <form
      ref={form}
      onSubmit={submit}
      onInput={() => (asked.current += 1)}
      onClickCapture={() => (asked.current += 1)}
      method="post"
      className="mt-6 space-y-6"
      noValidate
    >
      <input type="hidden" name="idempotency_key" value={key} />
      <nav aria-label="Kroki przyjęcia">
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((name, index) => {
            const n = (index + 1) as Step;
            return (
              <li key={name}>
                <button
                  type="button"
                  aria-current={n === step ? "step" : undefined}
                  disabled={checking}
                  onClick={() => (n === 4 ? send(runCheck) : go(n))}
                  className={cn(
                    "min-h-11 w-full border-t-[3px] pt-1.5 text-left text-[13px]",
                    n === step
                      ? "border-primary text-primary font-semibold"
                      : n < step
                        ? "border-foreground"
                        : "border-border text-muted-foreground",
                  )}
                >
                  <span aria-hidden>{n}. </span>
                  {name}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {step < 4 && state.errors && !checking && <Errors errors={state.errors} />}

      <div hidden={step === 4} className="sd-card max-w-[560px] space-y-6">
        <div hidden={step !== 1} className="space-y-6">
          {title(1)}
          <CustomerPicker mode={mode} onMode={setMode} picked={picked} onPick={setPicked} />
          {duplicates && !checking && (
            <div
              role="alert"
              className="border-destructive space-y-2 rounded-md border p-4 text-sm"
            >
              <p className="font-medium">Ten numer jest już w bazie. Kogo dotyczy zlecenie?</p>
              <div className="flex flex-wrap gap-2">
                {duplicates.map((person) => (
                  <Button
                    key={person.id}
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => {
                      setPicked(person);
                      setMode("existing");
                      setAnswered(state);
                    }}
                  >
                    Wybierz: {customerLabel(person)}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => send(runCheck, { confirm_phone: state.duplicatePhone! })}
                >
                  To inna osoba, dodaj nową
                </Button>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3">
            <Button type="submit" className="min-h-11">
              Dalej
            </Button>
          </div>
        </div>

        <div hidden={step !== 2} className="space-y-6">
          {title(2)}
          <StepDevice type={type} onType={setType} fields={state.fields ?? []} />
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => go((step - 1) as Step)}
            >
              Wstecz
            </Button>
            <Button type="submit" className="min-h-11">
              Dalej
            </Button>
          </div>
        </div>

        <div hidden={step !== 3} className="space-y-6">
          {title(3)}
          <StepService
            type={type}
            services={offered}
            selected={selected}
            onSelected={setSelected}
            building={building}
            employees={employees}
            onBackToDevice={() => go(2)}
          />
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => go((step - 1) as Step)}
            >
              Wstecz
            </Button>
            <Button type="submit" disabled={checking} className="min-h-11">
              {checking ? "Sprawdzanie…" : "Przejdź do podsumowania"}
            </Button>
          </div>
        </div>
      </div>

      {summary && (
        <section aria-labelledby="summary" className="space-y-4">
          <h2
            id="summary"
            ref={(element) => {
              titles.current[3] = element;
            }}
            tabIndex={-1}
            className="text-lg font-semibold outline-none"
          >
            Podsumowanie przed zapisem
          </h2>
          <Details sections={summary} />
          {saveState.errors && !saving && <Errors errors={saveState.errors} />}
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              className="min-h-11"
              disabled={saving || checking}
              onClick={() => send(save)}
            >
              {saving ? "Zapisywanie…" : "Zapisz zlecenie"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={saving}
              onClick={() => go(3)}
            >
              Wróć do edycji
            </Button>
          </div>
        </section>
      )}
    </form>
  );
}

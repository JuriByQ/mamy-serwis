"use client";

import { cn } from "cn";
import { startTransition, useActionState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { releaseOrder, saveQualityCheck, type FormResult } from "./actions";
import { QUALITY_ITEMS } from "./schema";

const label = "block text-sm font-medium";
const check = "flex min-h-11 items-center gap-2 text-sm";
const box = "space-y-3 rounded-md border p-4";

type Person = { id: string; name: string };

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

function EmployeeSelect({ text, employees }: { text: string; employees: Person[] }) {
  return (
    <label className={label}>
      {text}
      <select className={field} name="employee_id" defaultValue="">
        <option value="">Wybierz…</option>
        {employees.map((employee) => (
          <option key={employee.id} value={employee.id}>
            {employee.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Notes() {
  return (
    <label className={label}>
      Uwagi wewnętrzne (opcjonalne)
      <textarea className={cn(field, "py-2")} name="notes" rows={2} maxLength={1000} />
      <span className="text-muted-foreground block text-sm font-normal">
        Tylko dla pracowników: nie trafiają na dokument dla klienta. Tekst dla klienta dodaj w
        sekcji „Dla klienta” i wybierz go na wydruk.
      </span>
    </label>
  );
}

function FormError({ state, pending }: { state: FormResult; pending: boolean }) {
  if (pending || !state.error) return null;
  return (
    <p role="alert" className="text-destructive text-sm">
      {state.error}
    </p>
  );
}

export function QualityForm({ orderId, employees }: { orderId: string; employees: Person[] }) {
  const { state, submit, pending } = useForm(saveQualityCheck.bind(null, orderId));
  return (
    <section className={box} aria-labelledby="quality-heading">
      <h2 id="quality-heading" className="font-semibold">
        Kontrola jakości
      </h2>
      <form onSubmit={submit} method="post" className="space-y-3">
        <div>
          {QUALITY_ITEMS.map(([name, text]) => (
            <label key={name} className={check}>
              <input type="checkbox" className="size-5" name={name} />
              {text}
            </label>
          ))}
        </div>
        <p className="text-muted-foreground text-sm">
          Niezaznaczony punkt cofa zlecenie do realizacji. Zapisanej kontroli nie można poprawić.
        </p>
        <EmployeeSelect text="Kto sprawdził" employees={employees} />
        <Notes />
        <Button type="submit" disabled={pending} className="min-h-11">
          Zapisz kontrolę
        </Button>
        <FormError state={state} pending={pending} />
      </form>
    </section>
  );
}

export function ReleaseForm({
  picker,
  orderId,
  title,
  returning,
  employees,
  recipient,
  accessories,
  other,
}: {
  orderId: string;
  title: string;
  /** Zwrot po anulowaniu lub uznaniu naprawy za nieopłacalną. */
  returning: boolean;
  employees: Person[];
  recipient: string;
  accessories: { code: string; label: string }[];
  other: string | null;
  /** Wybór treści wydruku (D24). */
  picker: React.ReactNode;
}) {
  const { state, submit, pending } = useForm(releaseOrder.bind(null, orderId));
  return (
    <section className={box} aria-labelledby="release-heading">
      <h2 id="release-heading" className="font-semibold">
        {title}
      </h2>
      <form onSubmit={submit} method="post" className="space-y-3">
        <EmployeeSelect text="Kto wydał" employees={employees} />
        <label className={label}>
          Kto odebrał
          <input className={field} name="recipient_name" defaultValue={recipient} maxLength={200} />
        </label>
        <fieldset>
          <legend className="text-sm font-medium">Zwrócone akcesoria</legend>
          {accessories.length === 0 && !other && (
            <p className="text-muted-foreground text-sm">Przyjęto bez akcesoriów.</p>
          )}
          {accessories.map((item) => (
            <label key={item.code} className={check}>
              <input
                type="checkbox"
                className="size-5"
                name="returned_accessories"
                value={item.code}
              />
              {item.label}
            </label>
          ))}
          {other && (
            <label className={check}>
              <input type="checkbox" className="size-5" name="returned_other" />
              {other}
            </label>
          )}
        </fieldset>
        {returning && (
          <label className={label}>
            Powód zwrotu (zobaczy go klient)
            <textarea
              className={cn(field, "py-2")}
              name="customer_reason"
              rows={2}
              maxLength={300}
            />
            <input type="hidden" name="returning" value="1" />
            <span className="text-muted-foreground block text-sm font-normal">
              To nie jest wewnętrzna notatka o zmianie statusu. Wpisz tekst dla klienta.
            </span>
          </label>
        )}
        <Notes />
        {picker}
        <p className="text-muted-foreground text-sm">
          Zapisanego wydania nie można poprawić. Wybór treści wydruku można zmienić nową wersją
          dokumentu w zakładce „Dokumenty”.
        </p>
        <Button type="submit" disabled={pending} className="min-h-11">
          Wydaj sprzęt
        </Button>
        <FormError state={state} pending={pending} />
      </form>
    </section>
  );
}

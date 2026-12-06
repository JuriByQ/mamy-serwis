"use client";

import { Dialog } from "@base-ui/react/dialog";
import { cn } from "cn";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { anonymizeCustomer, type AnonymizeResult } from "./actions";

/** D17: nieodwracalna anonimizacja. Powód jest obowiązkowy i trafia do dziennika zdarzeń. */
export function AnonymizeDialog({ customerId }: { customerId: string }) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useActionState(
    async (previous: AnonymizeResult, data: FormData) => {
      const result = await anonymizeCustomer(customerId, previous, data);
      if (result.saved) setOpen(false);
      return result;
    },
    {} as AnonymizeResult,
  );
  // `onSubmit` zamiast `action`, żeby błąd nie czyścił powodu.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => run(data));
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger render={<Button variant="outline" className="min-h-11" />}>
        Zanonimizuj dane klienta
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Popup className="sd-card fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto shadow-xl">
          <Dialog.Title className="text-base font-semibold">Zanonimizuj dane klienta</Dialog.Title>
          <Dialog.Description className="text-muted-foreground text-sm">
            Nieodwracalnie usuniemy imię, nazwisko, telefon, e-mail i notatkę z karty, z historii
            zmian i z wystawionych dokumentów, także imię osoby odbierającej sprzęt. Zlecenia,
            numery i ceny zostają. Opisy i notatki wpisane w zleceniach zostają bez zmian, więc
            sprawdź je osobno.
          </Dialog.Description>
          <form onSubmit={submit} method="post" className="mt-3 space-y-3">
            <label className="block text-sm font-medium">
              Powód anonimizacji (wymagany)
              <textarea className={cn(field, "py-2")} name="reason" rows={3} maxLength={500} />
            </label>
            {!pending && state.error && (
              <p role="alert" className="text-destructive text-sm">
                {state.error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close render={<Button variant="outline" className="min-h-11" />}>
                Wróć
              </Dialog.Close>
              <Button type="submit" variant="destructive" disabled={pending} className="min-h-11">
                Zanonimizuj bezpowrotnie
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

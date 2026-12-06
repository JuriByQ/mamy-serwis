"use client";

import { Dialog } from "@base-ui/react/dialog";
import { cn } from "cn";
import { startTransition, useActionState, type FormEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { deleteOrder, type FormResult } from "./actions";

/** D38: usunięcie logiczne wymaga powodu; zlecenie zostaje w bazie i admin może je przywrócić. */
export function DeleteDialog({
  orderId,
  onClose,
  returnFocus,
}: {
  orderId: string;
  onClose: () => void;
  returnFocus?: RefObject<HTMLElement | null>;
}) {
  const [state, run, pending] = useActionState(async (previous: FormResult, data: FormData) => {
    const result = await deleteOrder(orderId, previous, data);
    if (result.saved) onClose();
    return result;
  }, {} as FormResult);
  // `onSubmit` zamiast `action`, żeby błąd nie czyścił powodu.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => run(data));
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Popup
          finalFocus={returnFocus}
          className="sd-card fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto shadow-xl"
        >
          <Dialog.Title className="text-base font-semibold">Usuń zlecenie</Dialog.Title>
          <Dialog.Description className="text-muted-foreground text-sm">
            Zlecenie zniknie z list i wyszukiwarki, ale zostanie w bazie z historią. Możesz je
            później przywrócić z widoku „Usunięte”.
          </Dialog.Description>
          <form onSubmit={submit} method="post" className="mt-3 space-y-3">
            <label className="block text-sm font-medium">
              Powód usunięcia (wymagany)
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
                Usuń zlecenie
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

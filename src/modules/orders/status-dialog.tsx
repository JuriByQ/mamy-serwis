"use client";

import { Dialog } from "@base-ui/react/dialog";
import { cn } from "cn";
import { startTransition, useActionState, type FormEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { TemplatePicker } from "@/modules/templates/template-picker";
import { changeStatus, type FormResult } from "./actions";
import { needsReason, STATUS_LABELS, type OrderStatus } from "./status";

export function StatusDialog({
  orderId,
  expected,
  to,
  label,
  onClose,
  returnFocus,
}: {
  orderId: string;
  expected: OrderStatus;
  to: OrderStatus;
  label: string;
  onClose: () => void;
  returnFocus?: RefObject<HTMLElement | null>;
}) {
  const [state, run, pending] = useActionState(async (previous: FormResult, data: FormData) => {
    const result = await changeStatus(orderId, expected, previous, data);
    if (result.saved) onClose();
    return result;
  }, {} as FormResult);
  // `onSubmit` zamiast `action`, żeby błąd nie czyścił notatki.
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
          <Dialog.Title className="text-base font-semibold">{label}</Dialog.Title>
          <Dialog.Description className="text-muted-foreground text-sm">
            Nowy status: {STATUS_LABELS[to]}
          </Dialog.Description>
          <form onSubmit={submit} method="post" className="mt-3 space-y-3">
            <input type="hidden" name="to" value={to} />
            <label className="block text-sm font-medium">
              Notatka {needsReason(to) ? "(wymagana)" : "(opcjonalna)"}
              <textarea className={cn(field, "py-2")} name="reason" rows={3} maxLength={1000} />
            </label>
            <TemplatePicker name="reason" categories={["internal_notes", "recommendations"]} />
            {!pending && state.error && (
              <p role="alert" className="text-destructive text-sm">
                {state.error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close render={<Button variant="outline" className="min-h-11" />}>
                Wróć
              </Dialog.Close>
              <Button type="submit" disabled={pending} className="min-h-11">
                Potwierdź
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { restoreOrder } from "./actions";

const moment = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});

/** Usunięte zlecenie jest tylko do odczytu; admin może je przywrócić z numerem i historią. */
export function DeletedBanner({
  orderId,
  deletedAt,
  reason,
}: {
  orderId: string;
  deletedAt: string;
  reason: string;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <section aria-label="Zlecenie usunięte" className="sd-card space-y-2 text-sm">
      <p className="font-semibold">Zlecenie usunięte {moment.format(new Date(deletedAt))}</p>
      <p className="break-words whitespace-pre-wrap">Powód: {reason}</p>
      <p className="text-muted-foreground">
        Zlecenie nie pojawia się na listach i nie można go zmieniać. Dane i historia zostają.
      </p>
      <Button
        type="button"
        className="min-h-11"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await restoreOrder(orderId);
            setError(result.error ?? "");
          })
        }
      >
        Przywróć zlecenie
      </Button>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}

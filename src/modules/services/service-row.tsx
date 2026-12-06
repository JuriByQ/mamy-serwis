"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { setServiceActive } from "./actions";
import type { Service } from "./queries";

export function ServiceRow({ service }: { service: Service }) {
  const [state, action, pending] = useActionState(
    setServiceActive.bind(null, service.id, !service.is_active),
    {},
  );

  return (
    <li className="px-4 py-3">
      <form action={action} className="flex flex-wrap items-center gap-3">
        <span className="grow font-medium">{service.name}</span>
        {!service.is_active && <span className="text-muted-foreground text-sm">nieaktywna</span>}
        <Button type="submit" variant="ghost" disabled={pending} className="min-h-11">
          {service.is_active ? "Dezaktywuj" : "Aktywuj"}
        </Button>
        {state.error && (
          <p role="alert" className="text-destructive w-full text-sm">
            {state.error}
          </p>
        )}
      </form>
    </li>
  );
}

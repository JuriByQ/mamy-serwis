"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { login } from "./actions";

const field = "border-input mt-1 block min-h-11 w-full rounded-md border px-3 text-base";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, { error: null, email: "" });

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-sm font-medium">
        E-mail
        <input
          className={field}
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={state.email}
          required
        />
      </label>
      <label className="block text-sm font-medium">
        Hasło
        <input
          className={field}
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="min-h-11 w-full">
        {pending ? "Logowanie…" : "Zaloguj się"}
      </Button>
    </form>
  );
}

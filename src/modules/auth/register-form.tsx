"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { register } from "./actions";

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, {
    error: null,
    email: "",
    done: false,
  });

  if (state.done) {
    return (
      <div role="status" className="mt-6 space-y-3 text-sm">
        <p>Konto założone. Jeśli wysłaliśmy do Ciebie e-mail, potwierdź w nim adres.</p>
        <p>
          Konto nie ma jeszcze dostępu do aplikacji. Poproś administratora o zatwierdzenie, a potem
          zaloguj się.
        </p>
        <Link href="/logowanie" className="underline">
          Przejdź do logowania
        </Link>
      </div>
    );
  }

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
        Hasło (co najmniej 12 znaków)
        <input
          className={field}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={200}
          required
        />
      </label>
      <label className="block text-sm font-medium">
        Powtórz hasło
        <input
          className={field}
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
        />
      </label>
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="min-h-11 w-full">
        {pending ? "Zakładanie konta…" : "Załóż konto"}
      </Button>
      <p className="text-muted-foreground text-sm">
        Masz już konto?{" "}
        <Link href="/logowanie" className="underline">
          Zaloguj się
        </Link>
      </p>
    </form>
  );
}

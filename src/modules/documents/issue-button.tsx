"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { issueDocument } from "./actions";
import type { DocumentType } from "./describe";

export function IssueButton({
  orderId,
  type,
  children,
  options,
  variant = "outline",
}: {
  orderId: string;
  type: DocumentType;
  children: React.ReactNode;
  /** Pola formularza wysyłane razem z żądaniem. */
  options?: React.ReactNode;
  variant?: "default" | "outline";
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  // `onSubmit` zamiast `action`, żeby wybór nie wracał do stanu początkowego.
  const issue = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    start(async () => setError((await issueDocument(orderId, type, data)).error ?? ""));
  };
  return (
    <form onSubmit={issue} method="post" className="space-y-3">
      {options}
      <Button type="submit" variant={variant} className="min-h-11" disabled={pending}>
        {children}
      </Button>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </form>
  );
}

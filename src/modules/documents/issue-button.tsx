"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { issueDocument } from "./actions";
import type { DocumentType } from "./describe";

export function IssueButton({
  orderId,
  type,
  children,
}: {
  orderId: string;
  type: DocumentType;
  children: React.ReactNode;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const issue = () => start(async () => setError((await issueDocument(orderId, type)).error ?? ""));
  return (
    <div>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        onClick={issue}
      >
        {children}
      </Button>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

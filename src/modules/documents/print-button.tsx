"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button type="button" className="min-h-11" onClick={() => window.print()}>
      <Printer aria-hidden="true" data-icon="inline-start" />
      Drukuj
    </Button>
  );
}

"use client";

import Form from "next/form";
import { useEffect, useRef } from "react";
import { field } from "@/lib/field";

export function GlobalSearch() {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  return (
    <Form action="/zlecenia" role="search" className="relative max-w-[460px]">
      <input
        ref={input}
        className={`${field} mt-0 md:pr-14`}
        type="search"
        name="q"
        aria-label="Szukaj zlecenia"
        aria-keyshortcuts="Control+K Meta+K"
        placeholder="Numer, telefon, nazwisko, model, S/N"
        title="Szukaj zlecenia (Ctrl/Cmd+K)"
      />
      <kbd
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-[5px] border px-1.5 font-mono text-[11px] md:block"
      >
        ⌘K
      </kbd>
    </Form>
  );
}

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
    <Form action="/zlecenia" role="search" className="max-w-3xl">
      <input
        ref={input}
        className={`${field} mt-0`}
        type="search"
        name="q"
        aria-label="Szukaj zlecenia"
        aria-keyshortcuts="Control+K Meta+K"
        placeholder="Numer, telefon, nazwisko, model, S/N"
        title="Szukaj zlecenia (Ctrl/Cmd+K)"
      />
    </Form>
  );
}

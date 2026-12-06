"use client";

import { createContext, useContext, useId, useRef, useState, type RefObject } from "react";
import { field } from "@/lib/field";
import { appendTemplate, CATEGORIES, pickable, type Template } from "./templates";

const TemplatesContext = createContext<Template[]>([]);

/** Szablony dla pól tekstowych ekranu; wybieraki odczytują je stąd, bez przekazywania w dół. */
export function TemplatesProvider({
  templates,
  children,
}: {
  templates: Template[] | null;
  children: React.ReactNode;
}) {
  return <TemplatesContext value={templates ?? []}>{children}</TemplatesContext>;
}

type Target = HTMLTextAreaElement | HTMLInputElement;

/** Zapisuje wartość tak, by zauważył ją też React (pole kontrolowane) i formularz (niekontrolowane). */
function setValue(target: Target, value: string) {
  const prototype = target instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(prototype.prototype, "value")?.set?.call(target, value);
  target.dispatchEvent(new Event("input", { bubbles: true }));
  target.focus();
}

/**
 * „Wstaw szablon”: wstawia KOPIĘ tekstu na koniec pola i niczego nie publikuje ani nie zapisuje.
 * `publicOnly`: pole, które zobaczy klient, oferuje tylko szablony „dla klienta”.
 * Pole wskazuje `target` (ref) albo `name` (pole formularza, w którym stoi wybierak).
 */
export function TemplatePicker({
  target,
  name,
  publicOnly = false,
  categories,
}: {
  target?: RefObject<Target | null>;
  name?: string;
  publicOnly?: boolean;
  /** Kategorie od najbardziej pasujących; domyślnie wszystkie. */
  categories?: readonly string[];
}) {
  const all = useContext(TemplatesContext);
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const panel = useId();

  const scoped = categories ? all.filter((t) => categories.includes(t.category)) : all;
  if (!pickable(scoped, { publicOnly }).length && !open) return null;
  const shown = pickable(scoped, { query, category, publicOnly });
  const offered = CATEGORIES.filter((c) => !categories || categories.includes(c.code));

  function find(): Target | null {
    if (target) return target.current;
    const form = root.current?.closest("form");
    const element = form && name ? form.elements.namedItem(name) : null;
    return element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement
      ? element
      : null;
  }

  function insert(template: Template) {
    const element = find();
    if (!element) return;
    const next = appendTemplate(
      element.value,
      template.body,
      element.maxLength > 0 ? element.maxLength : null,
      element instanceof HTMLTextAreaElement,
    );
    if (next === null) {
      setError("Ten tekst nie zmieści się w polu.");
      return;
    }
    setValue(element, next);
    setError("");
    setOpen(false);
  }

  return (
    <div ref={root} className="mt-1 text-sm">
      <button
        type="button"
        className="text-primary min-h-11 font-medium underline-offset-2 hover:underline md:min-h-8"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((value) => !value)}
      >
        Wstaw szablon
      </button>
      {open && (
        <div
          id={panel}
          role="group"
          aria-label="Szablony"
          className="mt-1 space-y-2 rounded-md border p-2"
        >
          <div className="flex flex-wrap gap-2">
            <input
              className={`${field} grow`}
              type="search"
              aria-label="Szukaj szablonu"
              placeholder="Szukaj…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {offered.length > 1 && (
              <select
                className={field}
                aria-label="Kategoria szablonu"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="">Wszystkie kategorie</option>
                {offered.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          {shown.length === 0 ? (
            <p className="text-muted-foreground">Brak pasujących szablonów.</p>
          ) : (
            <ul className="max-h-56 space-y-1 overflow-y-auto">
              {shown.map((template) => (
                <li key={template.id}>
                  <button
                    type="button"
                    className="hover:bg-muted min-h-11 w-full rounded-md px-2 py-1 text-left"
                    onClick={() => insert(template)}
                  >
                    <span className="block font-medium">{template.name}</span>
                    <span className="text-muted-foreground block text-[12.5px]">
                      {template.body}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

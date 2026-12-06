"use client";

import { cn } from "cn";
import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { saveTemplate, setTemplateActive } from "./actions";
import {
  BODY_MAX,
  CATEGORIES,
  categoryLabel,
  forcedVisibility,
  NAME_MAX,
  VISIBILITY_LABEL,
  type Template,
} from "./templates";

function TemplateForm({ template, onDone }: { template: Template | null; onDone?: () => void }) {
  const [category, setCategory] = useState(template?.category ?? "service_actions");
  const [state, action, pending] = useActionState(
    async (previous: Parameters<typeof saveTemplate>[1], formData: FormData) => {
      const result = await saveTemplate(template?.id ?? null, previous, formData);
      if (result.saved) onDone?.();
      return result;
    },
    {},
  );
  const forced = forcedVisibility(category);

  return (
    <form
      // Po zapisie nowego szablonu formularz wraca do pustego.
      key={state.saved && !template ? "saved" : "form"}
      action={action}
      className="space-y-2 text-sm"
    >
      <div className="flex flex-wrap gap-2">
        <label className="grow font-medium">
          Nazwa
          <input
            className={field}
            name="name"
            maxLength={NAME_MAX}
            defaultValue={template?.name ?? ""}
          />
        </label>
        <label className="font-medium">
          Kategoria
          <select
            className={field}
            name="category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="font-medium">
          Widoczność
          <select
            className={field}
            name="visibility"
            key={forced ?? "free"}
            defaultValue={forced ?? template?.visibility ?? "internal"}
            disabled={forced !== null}
          >
            <option value="internal">{VISIBILITY_LABEL.internal}</option>
            <option value="public">{VISIBILITY_LABEL.public}</option>
          </select>
        </label>
      </div>
      <label className="block font-medium">
        Treść
        <textarea
          className={cn(field, "py-2")}
          name="body"
          rows={3}
          maxLength={BODY_MAX}
          defaultValue={template?.body ?? ""}
        />
      </label>
      <p className="text-muted-foreground">
        „Dla klienta” oznacza tekst, który wolno wstawić do komunikatu dla klienta. Komunikaty dla
        klienta są zawsze „dla klienta”, notatki wewnętrzne zawsze wewnętrzne.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          {template ? "Zapisz szablon" : "Dodaj szablon"}
        </Button>
        {onDone && (
          <Button type="button" variant="outline" className="min-h-11" onClick={onDone}>
            Anuluj
          </Button>
        )}
      </div>
      {state.error && (
        <p role="alert" className="text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}

function TemplateRow({ template }: { template: Template }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function toggle() {
    start(async () => {
      const result = await setTemplateActive(template.id, !template.is_active);
      setError(result.error ?? "");
    });
  }

  return (
    <li className="space-y-2 px-4 py-3" aria-label={`Szablon: ${template.name}`}>
      {editing ? (
        <TemplateForm template={template} onDone={() => setEditing(false)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{template.name}</span>
            <span className="text-muted-foreground text-[12.5px]">
              {categoryLabel(template.category)} · {VISIBILITY_LABEL[template.visibility]}
              {template.is_active ? "" : " · wyłączony"}
            </span>
            <span className="grow" />
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setEditing(true)}
            >
              Edytuj
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={toggle}
            >
              {template.is_active ? "Wyłącz" : "Włącz"}
            </Button>
          </div>
          <p className="text-muted-foreground text-sm whitespace-pre-line">{template.body}</p>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </>
      )}
    </li>
  );
}

export function TemplateSettings({ templates }: { templates: Template[] | null }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [showInactive, setShowInactive] = useState(true);

  if (templates === null) {
    return (
      <p className="text-muted-foreground mt-2 text-sm">
        Szablony nie są jeszcze dostępne w tej bazie.
      </p>
    );
  }
  const needle = query.trim().toLocaleLowerCase("pl");
  const shown = templates.filter(
    (template) =>
      (showInactive || template.is_active) &&
      (!category || template.category === category) &&
      (!needle || `${template.name} ${template.body}`.toLocaleLowerCase("pl").includes(needle)),
  );

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="grow font-medium">
          Szukaj szablonu
          <input
            className={field}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="font-medium">
          Kategoria
          <select
            className={field}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">Wszystkie</option>
            {CATEGORIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(event) => setShowInactive(event.target.checked)}
          />
          Pokaż wyłączone
        </label>
      </div>
      <ul aria-label="Lista szablonów" className="bg-card divide-y rounded-xl border">
        {shown.length === 0 ? (
          <li className="text-muted-foreground px-4 py-3 text-sm">Brak pasujących szablonów.</li>
        ) : (
          shown.map((template) => (
            <TemplateRow
              key={`${template.id}-${template.name}-${template.body}`}
              template={template}
            />
          ))
        )}
      </ul>
      <div className="bg-card rounded-xl border px-4 py-3">
        <h3 className="mb-2 text-sm font-semibold">Nowy szablon</h3>
        <TemplateForm template={null} />
      </div>
    </div>
  );
}

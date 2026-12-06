"use client";

import { useRouter } from "next/navigation";
import { field } from "@/lib/field";
import type { Filters } from "./filters";
import { PRIORITIES, STATUS_LABELS } from "./status";
import { ordersHref, type Mode } from "./views";

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-muted-foreground block text-[12.5px]">
      {label}
      {/* Klucz sprawia, że po „Wstecz” pole pokazuje to samo, co adres. */}
      <select
        className={`${field} text-foreground sm:w-auto sm:min-w-40`}
        key={value ?? ""}
        defaultValue={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Wszystkie</option>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterBar({
  filters,
  mode,
  employees,
}: {
  filters: Filters;
  mode: Mode;
  employees: { id: string; name: string }[];
}) {
  const router = useRouter();
  const go = (patch: Partial<Filters>) => router.push(ordersHref(filters, mode, patch));
  return (
    <div className="mb-3 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
      <Select
        label="Status"
        value={filters.status}
        options={Object.entries(STATUS_LABELS)}
        onChange={(value) => go({ status: (value || undefined) as Filters["status"] })}
      />
      <Select
        label="Technik"
        value={filters.technician}
        options={[
          ["brak", "Nieprzypisany"],
          ...employees.map((e): [string, string] => [e.id, e.name]),
        ]}
        onChange={(value) => go({ technician: value || undefined })}
      />
      <Select
        label="Priorytet"
        value={filters.priority}
        options={PRIORITIES.map((item) => [item.value, item.label])}
        onChange={(value) => go({ priority: (value || undefined) as Filters["priority"] })}
      />
      <span className="text-muted-foreground pb-3 text-[12.5px]">filtry działają od razu</span>
    </div>
  );
}

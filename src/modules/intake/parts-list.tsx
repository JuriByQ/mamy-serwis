"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { formatGrosze, parsePrice, PART_CATEGORIES, partsTotalGrosze, SUPPLIERS } from "./parts";

const EMPTY = {
  category: "cpu",
  name: "",
  quantity: "1",
  serial: "",
  supplier: "shop",
  price: "",
};
type Row = typeof EMPTY & { id: number };

const label = "block text-sm font-medium";

export function PartsList({ visible }: { visible: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const nextId = useRef(0);

  if (!visible) return null;

  const set = (id: number, change: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)));
  const total = partsTotalGrosze(
    rows.map((row) => ({
      quantity: Number(row.quantity) || 0,
      unit_price: parsePrice(row.price) ?? null,
    })),
  );

  return (
    <section className="space-y-3" aria-labelledby="parts">
      <h2 id="parts" className="text-lg font-semibold">
        Lista części
      </h2>
      {rows.map((row, index) => (
        <fieldset key={row.id} className="grid gap-3 rounded-md border p-4 sm:grid-cols-2">
          <legend className="px-1 font-semibold">Część {index + 1}</legend>
          <label className={label}>
            Rodzaj
            <select
              className={field}
              name="part_category"
              value={row.category}
              onChange={(event) => set(row.id, { category: event.target.value })}
            >
              {PART_CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Nazwa i model
            <input
              className={field}
              name="part_name"
              value={row.name}
              maxLength={200}
              onChange={(event) => set(row.id, { name: event.target.value })}
            />
          </label>
          <label className={label}>
            Ilość
            <input
              className={field}
              name="part_quantity"
              inputMode="numeric"
              value={row.quantity}
              onChange={(event) => set(row.id, { quantity: event.target.value })}
            />
          </label>
          <label className={label}>
            Cena za sztukę (zł)
            <input
              className={field}
              name="part_price"
              inputMode="decimal"
              value={row.price}
              onChange={(event) => set(row.id, { price: event.target.value })}
            />
          </label>
          <label className={label}>
            Numer seryjny
            <input
              className={field}
              name="part_serial"
              value={row.serial}
              maxLength={200}
              onChange={(event) => set(row.id, { serial: event.target.value })}
            />
          </label>
          <label className={label}>
            Dostarcza
            <select
              className={field}
              name="part_supplier"
              value={row.supplier}
              onChange={(event) => set(row.id, { supplier: event.target.value })}
            >
              {SUPPLIERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 justify-self-start"
            aria-label={`Usuń część ${index + 1}`}
            onClick={() => setRows((current) => current.filter((other) => other.id !== row.id))}
          >
            Usuń
          </Button>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => {
            nextId.current += 1;
            const id = nextId.current;
            setRows((current) => [...current, { ...EMPTY, id }]);
          }}
        >
          Dodaj część
        </Button>
        <p className="font-semibold">
          Razem: <span data-testid="parts-total">{formatGrosze(total)}</span>
        </p>
      </div>
    </section>
  );
}

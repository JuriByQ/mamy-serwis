import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { listEmployees } from "@/modules/employees/queries";
import { readFilters, VIEWS, type SearchParams } from "@/modules/orders/filters";
import { listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";
import { PRIORITIES, STATUS_LABELS } from "@/modules/orders/status";

export const metadata: Metadata = { title: "Wszystkie zlecenia" };

function Filter({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: [string, string][];
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select className={field} name={name} defaultValue={value ?? ""} key={value ?? ""}>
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

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = readFilters(await searchParams);
  const [orders, employees] = await Promise.all([listOrders(filters), listEmployees()]);

  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Wszystkie zlecenia</h1>
      {filters.q && (
        <p className="mt-2 text-sm">
          Wyniki dla „{filters.q}”.{" "}
          <Link href="/zlecenia" className="underline">
            Wyczyść
          </Link>
        </p>
      )}
      <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {filters.q && <input type="hidden" name="q" value={filters.q} />}
        <Filter name="widok" label="Widok" value={filters.view} options={Object.entries(VIEWS)} />
        <Filter
          name="status"
          label="Status"
          value={filters.status}
          options={Object.entries(STATUS_LABELS)}
        />
        <Filter
          name="technik"
          label="Technik"
          value={filters.technician}
          options={[
            ["brak", "Nieprzypisany"],
            ...employees.map((e): [string, string] => [e.id, e.name]),
          ]}
        />
        <Filter
          name="priorytet"
          label="Priorytet"
          value={filters.priority}
          options={PRIORITIES.map((item) => [item.value, item.label])}
        />
        <Button type="submit" variant="outline" className="min-h-11 justify-self-start">
          Filtruj
        </Button>
      </form>
      <OrderList orders={orders} />
    </section>
  );
}

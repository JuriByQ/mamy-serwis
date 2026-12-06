import Link from "next/link";
import { deviceLabel } from "@/modules/devices/options";
import { listEmployees } from "@/modules/employees/queries";
import type { Filters } from "./filters";
import { listOrders, type OrderRow } from "./list";
import { isOverdue, todayInWarsaw } from "./status";
import { StatusBadge } from "./status-badge";

const LIMIT = 500;

type Column = { id: string; name: string; inactive: boolean; orders: OrderRow[] };

export async function TechnicianBoard({ filters }: { filters: Filters }) {
  const employees = await listEmployees();
  const people = [
    ...employees.map((e) => ({ id: e.id, name: e.name, inactive: !e.is_active })),
    { id: "brak", name: "Nieprzypisane", inactive: false },
  ].filter((person) => !filters.technician || person.id === filters.technician);
  // Osobne zapytanie na technika: cudze ani nieprzypisane zlecenia nie wypchną niczego z kolumny.
  const all: Column[] = await Promise.all(
    people.map(async (person) => ({
      ...person,
      orders: await listOrders(
        { ...filters, technician: person.id },
        { queue: true, limit: LIMIT },
      ),
    })),
  );
  // Nieaktywny technik z otwartymi zleceniami musi być widoczny, żeby je przejąć.
  const columns = all.filter((column) => !column.inactive || column.orders.length > 0);
  const today = todayInWarsaw();

  return (
    <div className="grid items-start gap-3.5 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
      {columns.map((column) => (
        <section
          key={column.id}
          className="sd-card min-w-0 !p-3.5"
          aria-labelledby={`queue-${column.id}`}
        >
          <h2 id={`queue-${column.id}`} className="font-semibold">
            {column.name}
          </h2>
          <p className="text-muted-foreground text-[12.5px]">
            {filters.view === "otwarte" ? "Otwarte" : "Zlecenia"}: {column.orders.length}
            {column.inactive && " · pracownik nieaktywny"}
          </p>
          {column.orders.length === 0 ? (
            <p className="text-muted-foreground mt-2">Brak zleceń.</p>
          ) : (
            <ul className="mt-2">
              {column.orders.map((order) => (
                <li key={order.id} className="relative space-y-1 border-t py-2.5">
                  <p className="break-words">
                    {deviceLabel(order.device_type, order.device_name)} · {order.customer_name}
                  </p>
                  <Link
                    href={`/zlecenia/${order.id}`}
                    className="text-muted-foreground block text-[12.5px] break-all underline after:absolute after:inset-0"
                  >
                    {order.order_number}
                  </Link>
                  <p className="flex flex-wrap gap-1">
                    <StatusBadge status={order.status} />
                    {order.priority === "urgent" && (
                      <span className="sd-tag sd-tag-amber">Pilny</span>
                    )}
                    {isOverdue(order.due_date, order.status, today) && (
                      <span className="sd-tag sd-tag-red">Przeterminowane</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {column.orders.length === LIMIT && (
            <p className="text-muted-foreground mt-2 text-[12.5px]">
              Pokazano pierwsze {LIMIT} pozycji. Zawęź wyszukiwanie.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

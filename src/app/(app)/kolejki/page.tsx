import type { Metadata } from "next";
import { listEmployees } from "@/modules/employees/queries";
import { readFilters, type SearchParams } from "@/modules/orders/filters";
import { listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";

export const metadata: Metadata = { title: "Kolejki techników" };

const LIMIT = 500;

export default async function QueuesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { q } = readFilters(await searchParams);
  const employees = await listEmployees();
  // Osobne zapytanie na technika: cudze ani nieprzypisane zlecenia nie wypchną niczego z kolejki.
  const all = await Promise.all(
    employees.map(async (employee) => ({
      employee,
      orders: await listOrders(
        { q, technician: employee.id, view: "otwarte" },
        { queue: true, limit: LIMIT },
      ),
    })),
  );
  // Nieaktywny technik z otwartymi zleceniami musi być widoczny, żeby je przejąć.
  const queues = all.filter((queue) => queue.employee.is_active || queue.orders.length > 0);

  return (
    <section className="max-w-3xl space-y-8">
      <h1 className="text-2xl font-semibold">Kolejki techników</h1>
      {queues.map(({ employee, orders }) => (
        <section key={employee.id} aria-labelledby={`queue-${employee.id}`}>
          <h2 id={`queue-${employee.id}`} className="text-lg font-semibold">
            {employee.name}
          </h2>
          <p className="text-muted-foreground text-sm">
            Otwarte: {orders.length}
            {!employee.is_active && " · pracownik nieaktywny"}
          </p>
          <OrderList orders={orders} limit={LIMIT} />
        </section>
      ))}
    </section>
  );
}

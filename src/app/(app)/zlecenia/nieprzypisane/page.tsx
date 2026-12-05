import type { Metadata } from "next";
import { readFilters, type SearchParams } from "@/modules/orders/filters";
import { listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";

export const metadata: Metadata = { title: "Nieprzypisane" };

export default async function UnassignedPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { q } = readFilters(await searchParams);
  const orders = await listOrders({ q, view: "nieprzypisane" }, { queue: true });

  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Nieprzypisane</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Otwarte zlecenia bez technika: najpierw pilne, potem według terminu i wieku.
      </p>
      <OrderList orders={orders} />
    </section>
  );
}

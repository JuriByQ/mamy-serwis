import type { Metadata } from "next";
import Link from "next/link";
import type { Filters } from "@/modules/orders/filters";
import { countOrders, listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";

export const metadata: Metadata = { title: "Dashboard" };

const CARDS: { title: string; href: string; filters: Omit<Filters, "q"> }[] = [
  { title: "Przyjęte dzisiaj", href: "/zlecenia?widok=dzis", filters: { view: "dzis" } },
  { title: "Przyjęte w miesiącu", href: "/zlecenia?widok=miesiac", filters: { view: "miesiac" } },
  {
    title: "Realizowane",
    href: "/zlecenia?status=in_progress",
    filters: { status: "in_progress" },
  },
  {
    title: "Oczekujące na diagnostykę",
    href: "/zlecenia?status=waiting_diagnostics",
    filters: { status: "waiting_diagnostics" },
  },
  {
    title: "Oczekujące na części",
    href: "/zlecenia?status=waiting_parts",
    filters: { status: "waiting_parts" },
  },
  {
    title: "Gotowe do odbioru",
    href: "/zlecenia?status=ready_for_pickup",
    filters: { status: "ready_for_pickup" },
  },
  {
    title: "Przeterminowane",
    href: "/zlecenia?widok=przeterminowane",
    filters: { view: "przeterminowane" },
  },
  { title: "Nieprzypisane", href: "/zlecenia/nieprzypisane", filters: { view: "nieprzypisane" } },
  { title: "Do zwrotu", href: "/zlecenia?widok=zwrot", filters: { view: "zwrot" } },
];

const RECENT = 10;

export default async function DashboardPage() {
  const [counts, recent] = await Promise.all([
    Promise.all(CARDS.map((card) => countOrders(card.filters))),
    listOrders({ q: "" }, { limit: RECENT }),
  ]);

  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {CARDS.map((card, index) => (
          <Link key={card.title} href={card.href} className="hover:bg-muted rounded-md border p-4">
            <span className="text-muted-foreground block text-sm">{card.title}</span>{" "}
            <span className="mt-1 block text-2xl font-semibold">{counts[index]}</span>
          </Link>
        ))}
      </div>
      <h2 className="mt-8 text-lg font-semibold">Ostatnie zlecenia</h2>
      <OrderList orders={recent} limit={Infinity} />
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/require-staff";
import { RememberList } from "@/modules/orders/back-link";
import { listEmployees } from "@/modules/employees/queries";
import { Activity } from "@/modules/orders/activity";
import { FilterBar } from "@/modules/orders/filter-bar";
import { readFilters, VIEWS, type Filters, type SearchParams } from "@/modules/orders/filters";
import { listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";
import { TechnicianBoard } from "@/modules/orders/technician-board";
import {
  ACTIVITY_KINDS,
  isQueue,
  MORE_VIEWS,
  ordersHref,
  readKind,
  readMode,
  resolveView,
  SAVED_VIEWS,
  feedFilterFor,
  type Mode,
} from "@/modules/orders/views";

export const metadata: Metadata = { title: "Zlecenia" };

const MODES: [Mode, string][] = [
  ["lista", "Lista"],
  ["technicy", "Według techników"],
  ["aktywnosc", "Aktywność"],
];

async function List({ filters }: { filters: Filters }) {
  const orders = await listOrders(filters, { queue: isQueue(filters.view) });
  return <OrderList orders={orders} filter={feedFilterFor(filters.view, filters.status)} />;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const filters = readFilters(params);
  const mode = readMode(params.tryb);
  const kind = readKind(params.typ);
  const view = resolveView(filters, mode);
  const { isAdmin } = await requireStaff();
  const employees = mode === "aktywnosc" ? [] : await listEmployees();

  const pill = (target: (typeof SAVED_VIEWS)[number]) => (
    <Link
      key={target}
      href={ordersHref(filters, mode, { view: target })}
      className="sd-chip"
      aria-current={view === target ? "page" : undefined}
    >
      {VIEWS[target]}
    </Link>
  );

  return (
    <section className="max-w-5xl">
      <RememberList />
      <h1 className="text-[23px]">Zlecenia</h1>
      {filters.q && (
        <p className="mt-2">
          Wyniki dla „{filters.q}”.{" "}
          <Link href="/zlecenia" className="underline">
            Wyczyść
          </Link>
        </p>
      )}
      <div className="my-4 flex flex-wrap items-start justify-between gap-3">
        {mode === "aktywnosc" ? (
          <nav aria-label="Rodzaj aktywności" className="flex flex-wrap gap-1.5">
            {Object.entries(ACTIVITY_KINDS).map(([key, text]) => (
              <Link
                key={key}
                href={`/zlecenia?tryb=aktywnosc&typ=${key}`}
                className="sd-chip"
                aria-current={kind === key ? "page" : undefined}
              >
                {text}
              </Link>
            ))}
          </nav>
        ) : (
          <nav aria-label="Widoki" className="flex flex-wrap items-start gap-1.5">
            {SAVED_VIEWS.map(pill)}
            <details open={view !== undefined && MORE_VIEWS.includes(view)}>
              <summary className="sd-chip">Więcej</summary>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {MORE_VIEWS.map(pill)}
                {isAdmin && (
                  <Link href="/zlecenia/usuniete" className="sd-chip">
                    Usunięte
                  </Link>
                )}
              </div>
            </details>
          </nav>
        )}
        <nav aria-label="Tryb" className="sd-segmented">
          {MODES.map(([key, text]) => (
            <Link
              key={key}
              href={ordersHref(filters, key)}
              aria-current={mode === key ? "page" : undefined}
            >
              {text}
            </Link>
          ))}
        </nav>
      </div>
      {mode === "aktywnosc" ? (
        <Activity kind={kind} />
      ) : (
        <>
          <FilterBar filters={filters} mode={mode} employees={employees} />
          {mode === "technicy" ? (
            <TechnicianBoard filters={{ ...filters, view }} />
          ) : (
            <List filters={{ ...filters, view }} />
          )}
        </>
      )}
    </section>
  );
}

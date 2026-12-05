import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Details, type Section } from "@/components/details";
import { displayName } from "@/modules/customers/display-name";
import { describeDevice } from "@/modules/devices/describe";
import { listEmployees } from "@/modules/employees/queries";
import { describeParts } from "@/modules/intake/describe-part";
import { History } from "@/modules/orders/history";
import { StatusForm, TechnicianForm } from "@/modules/orders/order-forms";
import { getOrder, type Order } from "@/modules/orders/queries";
import {
  formatDay,
  isOverdue,
  priorityLabel,
  STATUS_LABELS,
  todayInWarsaw,
} from "@/modules/orders/status";

export const metadata: Metadata = { title: "Zlecenie" };

const received = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});

function summary(order: Order): Section[] {
  const sections: Section[] = [
    {
      title: "Przyjęcie",
      rows: [
        ["Data przyjęcia", received.format(new Date(order.received_at))],
        ["Opis usterki", order.fault_description],
        ["Osoba przyjmująca", order.receiver.name],
        ["Technik", order.technician?.name ?? "Nieprzypisany"],
        ["Priorytet", priorityLabel(order.priority)],
        ["Termin", order.due_date ? formatDay(order.due_date) : "bez terminu"],
      ],
    },
    {
      title: "Usługi",
      rows: order.order_services.map((item) => [item.service_catalog.name, item.description]),
    },
  ];
  const parts = describeParts(order.order_parts);
  if (parts.length > 0) {
    sections.push({ title: "Części", rows: parts });
  }
  return sections;
}

const TABS = [
  ["", "Podsumowanie"],
  ["urzadzenie", "Urządzenie"],
  ["historia", "Historia"],
] as const;

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ zakladka?: string; zapisano?: string }>;
}) {
  const [{ id }, { zakladka, zapisano }] = await Promise.all([params, searchParams]);
  const order = await getOrder(id);
  if (!order) notFound();

  const current = zakladka === "urzadzenie" || zakladka === "historia" ? zakladka : "";
  const employees = current
    ? []
    : (await listEmployees()).filter(
        (employee) => employee.is_active || employee.id === order.assigned_technician,
      );
  const tab = (active: boolean) =>
    cn("flex min-h-11 items-center border-b-2 px-3 text-sm", {
      "border-primary font-semibold": active,
      "text-muted-foreground border-transparent": !active,
    });

  return (
    <section className="max-w-3xl space-y-4">
      {zapisano && (
        <p role="status" className="rounded-md border p-3 text-sm">
          Zlecenie zapisane.
        </p>
      )}
      <h1 className="text-lg font-semibold break-all sm:text-2xl">{order.order_number}</h1>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span data-testid="order-status" className="rounded-md border px-2 py-1">
          {STATUS_LABELS[order.status]}
        </span>
        <span className="rounded-md border px-2 py-1">{priorityLabel(order.priority)}</span>
        {isOverdue(order.due_date, order.status, todayInWarsaw()) && (
          <span className="border-destructive text-destructive rounded-md border px-2 py-1">
            Przeterminowane
          </span>
        )}
        <Link href={`/klienci/${order.customers.id}`} className="underline">
          {displayName(order.customers)}
        </Link>
        <span>{order.customers.phone}</span>
        <span data-testid="order-technician" className="text-muted-foreground">
          Technik: {order.technician?.name ?? "brak"}
        </span>
      </p>
      <nav aria-label="Zakładki zlecenia" className="flex flex-wrap border-b">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={key ? `/zlecenia/${order.id}?zakladka=${key}` : `/zlecenia/${order.id}`}
            className={tab(current === key)}
            aria-current={current === key ? "true" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {current === "urzadzenie" && (
        <Details sections={[{ title: "Urządzenie", rows: describeDevice(order.devices) }]} />
      )}
      {current === "historia" && <History order={order} />}
      {current === "" && (
        <>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <StatusForm key={order.status} orderId={order.id} status={order.status} />
            <TechnicianForm
              orderId={order.id}
              current={order.assigned_technician ?? ""}
              employees={employees}
            />
          </div>
          <Details sections={summary(order)} />
        </>
      )}
    </section>
  );
}

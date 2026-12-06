import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Details, type Section } from "@/components/details";
import { buttonVariants } from "@/components/ui/button";
import { fullName } from "@/modules/customers/display-name";
import { describeDevice } from "@/modules/devices/describe";
import { ACCESSORIES } from "@/modules/devices/options";
import { ReportForm } from "@/modules/diagnostics/report-form";
import { ReportList } from "@/modules/diagnostics/report-list";
import { DOCUMENT_TITLES } from "@/modules/documents/describe";
import { DocumentList } from "@/modules/documents/document-list";
import { IssueButton } from "@/modules/documents/issue-button";
import { PrintPicker } from "@/modules/documents/print-picker";
import { QualityForm, ReleaseForm } from "@/modules/documents/release-forms";
import { listEmployees } from "@/modules/employees/queries";
import { describeParts } from "@/modules/intake/describe-part";
import { History } from "@/modules/orders/history";
import { OrderActions } from "@/modules/orders/order-actions";
import { TechnicianForm } from "@/modules/orders/order-forms";
import { OrderHeader } from "@/modules/orders/order-header";
import { getOrder, type Order } from "@/modules/orders/queries";
import { CLOSED, formatDay, HINTS, priorityLabel } from "@/modules/orders/status";
import { StepBar } from "@/modules/orders/step-bar";
import { WorkLogForm } from "@/modules/work-logs/log-form";
import { WorkLogList } from "@/modules/work-logs/log-list";
import { Stopwatch } from "@/modules/work-logs/stopwatch";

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
  ["diagnostyka", "Diagnostyka"],
  ["dziennik", "Dziennik pracy"],
  ["historia", "Historia"],
  ["dokumenty", "Dokumenty"],
] as const;

/** Najnowsza wersja dokumentu danego rodzaju (lista jest posortowana po wersji). */
const latest = (order: Order, type: "intake" | "release") =>
  order.documents.filter((document) => document.type === type).at(-1);

function Documents({ order }: { order: Order }) {
  return (
    <div className="space-y-4">
      <DocumentList documents={order.documents} />
      <p className="text-muted-foreground text-sm">
        Dokument pokazuje dane z chwili wystawienia. Po poprawieniu danych wystaw nową wersję;
        poprzednie zostają.
      </p>
      <div className="flex flex-wrap gap-3">
        <IssueButton orderId={order.id} type="intake">
          Wystaw nową wersję przyjęcia
        </IssueButton>
      </div>
      {order.order_releases && (
        <IssueButton
          orderId={order.id}
          type="release"
          options={
            <PrintPicker
              // Nowa wersja ma zaczynać od zapisanego wyboru.
              key={latest(order, "release")?.id}
              logs={order.work_logs}
              report={order.diagnostics[0]}
              previous={latest(order, "release")?.print ?? undefined}
            />
          }
        >
          Wystaw nową wersję wydania
        </IssueButton>
      )}
    </div>
  );
}

function Diagnostics({
  order,
  employees,
}: {
  order: Order;
  employees: { id: string; name: string }[];
}) {
  const assigned = employees.find((employee) => employee.id === order.assigned_technician);
  return (
    <div className="space-y-4">
      {CLOSED.includes(order.status) ? (
        <p className="text-muted-foreground text-sm">
          Zlecenie jest zamknięte, nie można dodać raportu.
        </p>
      ) : (
        <ReportForm
          orderId={order.id}
          employees={employees}
          technician={assigned?.id ?? ""}
          latest={order.diagnostics[0]}
        />
      )}
      <ReportList reports={order.diagnostics} />
    </div>
  );
}

function WorkLogs({
  order,
  employees,
}: {
  order: Order;
  employees: { id: string; name: string }[];
}) {
  const assigned = employees.find((employee) => employee.id === order.assigned_technician);
  return (
    <div className="space-y-4">
      {CLOSED.includes(order.status) ? (
        <p className="text-muted-foreground text-sm">
          Zlecenie jest zamknięte, nie można dodać wpisu.
        </p>
      ) : (
        <WorkLogForm
          orderId={order.id}
          employees={employees}
          technician={assigned?.id ?? ""}
          logs={order.work_logs}
        />
      )}
      <WorkLogList logs={order.work_logs} />
    </div>
  );
}

function Closing({
  order,
  employees,
}: {
  order: Order;
  employees: { id: string; name: string }[];
}) {
  if (order.status === "quality_check") {
    return <QualityForm orderId={order.id} employees={employees} />;
  }
  const returning = order.status === "cancelled" || order.status === "uneconomical";
  if (order.order_releases || !(order.status === "ready_for_pickup" || returning)) return null;
  return (
    <ReleaseForm
      orderId={order.id}
      title={returning ? "Zwrot sprzętu" : "Wydanie sprzętu"}
      employees={employees}
      recipient={fullName(order.customers)}
      accessories={ACCESSORIES[order.devices.type].filter((item) =>
        order.devices.accessories.includes(item.code),
      )}
      other={order.devices.accessories_other}
      picker={<PrintPicker logs={order.work_logs} report={order.diagnostics[0]} />}
    />
  );
}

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

  const current = TABS.find(([key]) => key === zakladka)?.[0] ?? "";
  const everyone = ["", "diagnostyka", "dziennik"].includes(current) ? await listEmployees() : [];
  const employees = everyone.filter(
    (employee) => employee.is_active || employee.id === order.assigned_technician,
  );
  // D3: w nowych wpisach tylko aktywni.
  const active = everyone.filter((employee) => employee.is_active);
  const released = Boolean(order.order_releases);
  const noFault = order.diagnostics[0]?.result === "no_fault_found";
  const hint = order.status === "diagnostics" && noFault ? undefined : HINTS[order.status];
  const tab = (active: boolean) =>
    cn("flex min-h-11 items-center border-b-2 px-3 text-sm", {
      "border-primary font-semibold": active,
      "text-muted-foreground border-transparent": !active,
    });

  return (
    <section className="max-w-[1008px] space-y-4">
      {zapisano && (
        <p role="status" className="rounded-md border p-3 text-sm">
          Zlecenie zapisane.
        </p>
      )}
      <OrderHeader order={order} />
      <StepBar status={order.status} />
      <section aria-labelledby="fault" className="sd-card space-y-3">
        <h2 id="fault" className="text-muted-foreground text-[13px] font-semibold">
          Zgłoszona usterka
        </h2>
        <p className="break-words whitespace-pre-line">{order.fault_description}</p>
        <OrderActions
          key={order.id}
          orderId={order.id}
          status={order.status}
          report={noFault ? "no_fault" : order.diagnostics[0] ? "other" : "none"}
          released={released}
          releaseDocumentId={latest(order, "release")?.id}
        />
        {hint && <p className="text-muted-foreground text-sm">{hint}</p>}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        {(["intake", "release"] as const).map((type) => {
          const document = latest(order, type);
          // Po wydaniu dokument wydania ma już główny przycisk.
          if (!document || (type === "release" && released)) return null;
          return (
            <Link
              key={type}
              href={`/dokumenty/${document.id}`}
              className={buttonVariants({ variant: "outline", className: "min-h-11" })}
            >
              Drukuj {DOCUMENT_TITLES[type].toLowerCase()}
            </Link>
          );
        })}
        {!latest(order, "intake") && !current && (
          <IssueButton orderId={order.id} type="intake">
            Wystaw potwierdzenie przyjęcia
          </IssueButton>
        )}
      </div>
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
      {current === "diagnostyka" && <Diagnostics order={order} employees={active} />}
      {current === "dziennik" && <WorkLogs order={order} employees={active} />}
      {current === "historia" && <History order={order} />}
      {current === "dokumenty" && <Documents order={order} />}
      {current === "" && (
        <>
          <div id="formularz" className="scroll-mt-4">
            <Closing order={order} employees={active} />
          </div>
          {!CLOSED.includes(order.status) && (
            <Stopwatch
              orderId={order.id}
              timers={order.timers}
              employees={active}
              technician={
                active.some((employee) => employee.id === order.assigned_technician)
                  ? order.assigned_technician!
                  : ""
              }
            />
          )}
          {CLOSED.includes(order.status) ? (
            <p className="text-muted-foreground rounded-md border p-4 text-sm">
              Zlecenie jest zamknięte, nie można zmienić technika.
            </p>
          ) : (
            <TechnicianForm
              orderId={order.id}
              current={order.assigned_technician ?? ""}
              employees={employees}
            />
          )}
          <Details sections={summary(order)} />
        </>
      )}
    </section>
  );
}

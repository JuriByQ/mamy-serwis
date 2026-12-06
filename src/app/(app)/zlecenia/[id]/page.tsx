import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { IssueButton } from "@/modules/documents/issue-button";
import { listEmployees } from "@/modules/employees/queries";
import { EntryPanel } from "@/modules/orders/entry-panel";
import { FaultText } from "@/modules/orders/fault-text";
import { readFeedFilter } from "@/modules/orders/feed";
import { Feed } from "@/modules/orders/feed-view";
import { legacyTab } from "@/modules/orders/legacy-tab";
import { OrderActions } from "@/modules/orders/order-actions";
import { OrderHeader } from "@/modules/orders/order-header";
import { OrderSide } from "@/modules/orders/order-side";
import { getOrder, type Order } from "@/modules/orders/queries";
import { visibleForm } from "@/modules/orders/stage";
import { CLOSED, HINTS } from "@/modules/orders/status";
import { StepBar } from "@/modules/orders/step-bar";
import { Stopwatch } from "@/modules/work-logs/stopwatch";

export const metadata: Metadata = { title: "Zlecenie" };

/** Najnowsza wersja dokumentu danego rodzaju (lista jest posortowana po wersji). */
const latest = (order: Order, type: "intake" | "release") =>
  order.documents.filter((document) => document.type === type).at(-1);

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const moved = legacyTab(query.zakladka);
  if (moved !== undefined) redirect(`/zlecenia/${id}${moved}`);
  const [order, everyone] = await Promise.all([getOrder(id), listEmployees()]);
  if (!order) notFound();

  const employees = everyone.filter(
    (employee) => employee.is_active || employee.id === order.assigned_technician,
  );
  // D3: w nowych wpisach tylko aktywni.
  const active = everyone.filter((employee) => employee.is_active);
  const released = Boolean(order.order_releases);
  const noFault = order.diagnostics[0]?.result === "no_fault_found";
  const hint = order.status === "diagnostics" && noFault ? undefined : HINTS[order.status];
  const form = visibleForm(query.formularz, order.status, released);

  return (
    <section className="max-w-[1008px] space-y-4">
      {query.zapisano && (
        <div className="space-y-2">
          <p role="status" className="sd-card text-sm">
            Zlecenie zapisane.
          </p>
          {!latest(order, "intake") && (
            <IssueButton orderId={order.id} type="intake">
              Wystaw potwierdzenie przyjęcia
            </IssueButton>
          )}
        </div>
      )}
      <OrderHeader order={order} />
      <StepBar status={order.status} />
      <div className="grid items-start gap-[22px] lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          <section aria-labelledby="fault" className="sd-card space-y-3">
            <h2 id="fault" className="text-muted-foreground text-[13px] font-semibold">
              Zgłoszona usterka
            </h2>
            <FaultText key={order.id} text={order.fault_description} />
            <OrderActions
              key={order.id}
              orderId={order.id}
              status={order.status}
              report={noFault ? "no_fault" : order.diagnostics[0] ? "other" : "none"}
              released={released}
              releaseDocumentId={latest(order, "release")?.id}
            />
            {hint && <p className="text-muted-foreground text-sm">{hint}</p>}
            {latest(order, "intake") && (
              <Link
                href={`/dokumenty/${latest(order, "intake")!.id}`}
                className={buttonVariants({ variant: "outline", className: "min-h-11" })}
              >
                Drukuj potwierdzenie przyjęcia
              </Link>
            )}
          </section>
          {form && (
            <EntryPanel
              order={order}
              form={form}
              popraw={typeof query.popraw === "string" ? query.popraw : undefined}
              employees={active}
            />
          )}
          <Feed
            order={order}
            filter={readFeedFilter(query.filtr)}
            oldestFirst={query.kolejnosc === "najstarsze"}
          />
        </div>
        <div className="min-w-0 space-y-4">
          {!CLOSED.includes(order.status) && (
            <Stopwatch
              key={`${order.id}-${order.status}`}
              orderId={order.id}
              status={order.status}
              timers={order.timers}
              employees={active}
              technician={
                active.some((employee) => employee.id === order.assigned_technician)
                  ? order.assigned_technician!
                  : ""
              }
            />
          )}
          <OrderSide order={order} employees={employees} />
        </div>
      </div>
    </section>
  );
}

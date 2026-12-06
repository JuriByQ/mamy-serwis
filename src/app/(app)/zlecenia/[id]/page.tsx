import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Printer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { IssueButton } from "@/modules/documents/issue-button";
import { requireStaff } from "@/lib/auth/require-staff";
import { currentEmployeeId, listEmployees } from "@/modules/employees/queries";
import { EntryPanel } from "@/modules/orders/entry-panel";
import { FaultText } from "@/modules/orders/fault-text";
import { readFeedFilter } from "@/modules/orders/feed";
import { Feed } from "@/modules/orders/feed-view";
import { DeletedBanner } from "@/modules/orders/deleted-banner";
import { legacyTab } from "@/modules/orders/legacy-tab";
import { OrderActions } from "@/modules/orders/order-actions";
import { OrderHeader } from "@/modules/orders/order-header";
import { getOrderTimes } from "@/modules/sla/queries";
import { OrderSummary } from "@/modules/orders/order-summary";
import { OrderSide } from "@/modules/orders/order-side";
import { getOrder, type Order } from "@/modules/orders/queries";
import { visibleForm } from "@/modules/orders/stage";
import { CLOSED, HINTS } from "@/modules/orders/status";
import { StepBar } from "@/modules/orders/step-bar";
import { listTemplates } from "@/modules/templates/queries";
import { TemplatesProvider } from "@/modules/templates/template-picker";
import { listWorkSessions } from "@/modules/work-logs/queries";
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
  const [{ isAdmin }, order, everyone, templates, times, sessions] = await Promise.all([
    requireStaff(),
    getOrder(id),
    listEmployees(),
    listTemplates(),
    getOrderTimes(id),
    listWorkSessions(id),
  ]);
  if (!order) notFound();

  const employees = everyone.filter(
    (employee) => employee.is_active || employee.id === order.assigned_technician,
  );
  // D3: w nowych wpisach tylko aktywni.
  const activeAll = everyone.filter((employee) => employee.is_active);
  // D34: pracownik zapisuje diagnozę, pracę, kontrolę i czas tylko jako własny profil.
  const own = isAdmin ? null : await currentEmployeeId();
  const active = isAdmin ? activeAll : activeAll.filter((employee) => employee.id === own);
  const released = Boolean(order.order_releases);
  const noFault = order.diagnostics[0]?.result === "no_fault_found";
  const hint = order.status === "diagnostics" && noFault ? undefined : HINTS[order.status];
  const form = visibleForm(query.formularz, order.status, released);
  const intake = latest(order, "intake");

  // D38: usunięte zlecenie (widzi je tylko admin) jest zamrożone: nagłówek, przywrócenie i historia.
  if (order.deletion) {
    return (
      <section className="max-w-[1008px] space-y-4">
        <OrderHeader order={order} times={times} />
        <DeletedBanner
          orderId={order.id}
          deletedAt={order.deletion.deleted_at}
          reason={order.deletion.reason}
        />
        <Feed
          order={order}
          sessions={sessions}
          filter={readFeedFilter(query.filtr)}
          oldestFirst={query.kolejnosc === "najstarsze"}
        />
      </section>
    );
  }

  return (
    <TemplatesProvider templates={templates}>
      <section className="max-w-[1008px] space-y-4">
        {query.zapisano && (
          <div className="sd-card flex flex-wrap items-center justify-between gap-3 text-sm">
            <p role="status">Zlecenie zapisane.</p>
            {intake ? (
              <Link
                href={`/dokumenty/${intake.id}`}
                className={buttonVariants({ variant: "outline", className: "min-h-11" })}
              >
                <Printer aria-hidden="true" data-icon="inline-start" />
                Drukuj potwierdzenie przyjęcia
              </Link>
            ) : (
              <IssueButton orderId={order.id} type="intake">
                Wystaw potwierdzenie przyjęcia
              </IssueButton>
            )}
          </div>
        )}
        <OrderHeader order={order} times={times} />
        {!isAdmin && own === null && (
          <p role="status" className="sd-card text-sm">
            To konto nie ma powiązanego profilu pracownika, więc nie zapiszesz diagnozy, pracy,
            kontroli ani czasu. Poproś administratora o powiązanie konta w Ustawieniach.
          </p>
        )}
        <StepBar status={order.status} />
        <div className="grid items-start gap-[22px] lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0 space-y-4">
            <section aria-labelledby="fault" className="sd-card space-y-3">
              <h2 id="fault" className="text-muted-foreground text-[13px] font-semibold">
                Zgłoszona usterka
              </h2>
              <FaultText key={`fault-${order.id}`} text={order.fault_description} />
              <OrderActions
                key={`actions-${order.id}`}
                orderId={order.id}
                status={order.status}
                report={noFault ? "no_fault" : order.diagnostics[0] ? "other" : "none"}
                released={released}
                releaseDocumentId={latest(order, "release")?.id}
                isAdmin={isAdmin}
              />
              {hint && <p className="text-muted-foreground text-sm">{hint}</p>}
            </section>
            <OrderSummary order={order} sessions={sessions} />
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
              sessions={sessions}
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
                notePoints={order.note_points}
                employees={active}
                technician={
                  active.some((employee) => employee.id === order.assigned_technician)
                    ? order.assigned_technician!
                    : ""
                }
              />
            )}
            <OrderSide order={order} employees={employees} times={times} sessions={sessions} />
          </div>
        </div>
      </section>
    </TemplatesProvider>
  );
}

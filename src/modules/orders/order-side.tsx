import Link from "next/link";
import { cn } from "@/lib/utils";
import { Details } from "@/components/details";
import { countOrdersByCustomer } from "@/modules/customers/queries";
import { displayName } from "@/modules/customers/display-name";
import { DeviceEditor } from "@/modules/devices/device-editor";
import { DocumentList } from "@/modules/documents/document-list";
import { IssueButton } from "@/modules/documents/issue-button";
import { PrintPicker } from "@/modules/documents/print-picker";
import { CustomerSection } from "@/modules/messages/customer-section";
import { formatDuration, limitLabel, type OrderTimes } from "@/modules/sla/sla";
import { ACTIVITIES, type WorkLog } from "@/modules/work-logs/activities";
import { segmentRows, technicianTimes, type SessionRow } from "@/modules/work-logs/sessions";
import { describeParts } from "@/modules/intake/describe-part";
import { DetailsEditor } from "./details-editor";
import { TechnicianForm } from "./order-forms";
import type { Order } from "./queries";
import { CLOSED } from "./status";

const received = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});

/** Zwijana sekcja; jej nazwa jest też nazwą grupy dla czytników. */
function Fold({
  id,
  title,
  open,
  children,
}: {
  id?: string;
  title: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details id={id} open={open} aria-label={title} className="group scroll-mt-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold">
        <span aria-hidden className="text-muted-foreground group-open:rotate-90">
          ▸
        </span>
        {title}
      </summary>
      <div className="space-y-3 pb-3 text-sm">{children}</div>
    </details>
  );
}

function Rows({ rows, spread }: { rows: [string, string][]; spread?: boolean }) {
  return (
    <dl
      className={cn(
        "grid gap-x-3 gap-y-1",
        spread
          ? "grid-cols-[auto_minmax(0,1fr)] text-sm [&_dd]:text-right [&_dd]:font-medium"
          : "grid-cols-[minmax(0,9rem)_minmax(0,1fr)]",
      )}
    >
      {rows.map(([label, value], index) => (
        <div key={`${label}-${index}`} className="contents">
          <dt className="text-muted-foreground break-words">{label}</dt>
          <dd className="break-words whitespace-pre-wrap">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Documents({ order }: { order: Order }) {
  const latest = (type: "intake" | "release") =>
    order.documents.filter((document) => document.type === type).at(-1);
  return (
    <>
      <DocumentList documents={order.documents} />
      <p className="text-muted-foreground">
        Dokument pokazuje dane z chwili wystawienia. Po poprawieniu danych wystaw nową wersję;
        poprzednie zostają.
      </p>
      <IssueButton orderId={order.id} type="intake">
        {latest("intake") ? "Wystaw nową wersję przyjęcia" : "Wystaw potwierdzenie przyjęcia"}
      </IssueButton>
      {order.order_releases && (
        <IssueButton
          orderId={order.id}
          type="release"
          options={
            <PrintPicker
              // Nowa wersja ma zaczynać od zapisanego wyboru.
              key={latest("release")?.id}
              logs={order.work_logs}
              points={order.note_points}
              messages={order.customer_messages}
              report={order.diagnostics[0]}
              previous={latest("release")?.print ?? undefined}
            />
          }
        >
          Wystaw nową wersję wydania
        </IssueButton>
      )}
    </>
  );
}

const moment = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Warsaw",
});

/** E6: czas każdego technika, liczba sesji i historia odcinków. Nakład to suma ich czasów. */
function WorkTimes({ sessions, logs }: { sessions: SessionRow[]; logs: WorkLog[] }) {
  const people = technicianTimes(sessions, logs);
  const segments = segmentRows(sessions);
  if (people.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-muted-foreground text-[13px] font-semibold">Czas pracy techników</h3>
      <ul aria-label="Czas pracy techników" className="space-y-1">
        {people.map((person) => (
          <li key={person.name} className="flex flex-wrap justify-between gap-x-3">
            <span className="break-words">{person.name}</span>
            <span className="font-medium">
              {formatDuration(person.seconds)}
              {person.sessions > 0 && `, sesje: ${person.sessions}`}
            </span>
          </li>
        ))}
      </ul>
      {segments.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2">
            Odcinki pracy ({segments.length})
          </summary>
          <ul className="space-y-1">
            {segments.map((segment) => (
              <li key={segment.key} className="break-words">
                {segment.name}, {ACTIVITIES[segment.activity]}:{" "}
                {moment.format(new Date(segment.startedAt))}
                {segment.endedAt ? ` – ${moment.format(new Date(segment.endedAt))}` : " – trwa"}
                {segment.historical && " (czas sprzed zapisu odcinków)"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** E5: trzy czasy osobno. Pauza nie jest pracą, a praca nie jest czasem SLA. */
function Times({
  times,
  sessions,
  logs,
}: {
  times: OrderTimes;
  sessions: SessionRow[];
  logs: WorkLog[];
}) {
  const rows: [string, string][] = [
    ["Czas kalendarzowy", formatDuration(times.calendar_seconds)],
    ["Czas pracy", formatDuration(times.work_seconds)],
    ["Czas SLA", formatDuration(times.sla_seconds)],
    ["Wstrzymane", formatDuration(times.paused_seconds)],
    [
      "Limit SLA",
      times.limit_seconds === null ? limitLabel(null) : limitLabel(times.limit_seconds / 3600),
    ],
  ];
  return (
    <>
      <Rows rows={rows} spread />
      <WorkTimes sessions={sessions} logs={logs} />
    </>
  );
}

export async function OrderSide({
  order,
  employees,
  times,
  sessions = [],
}: {
  order: Order;
  employees: { id: string; name: string }[];
  times?: OrderTimes | null;
  sessions?: SessionRow[];
}) {
  const { customers: customer } = order;
  const counts = await countOrdersByCustomer([customer.id]);
  const parts = describeParts(order.order_parts);
  const services: [string, string][] = order.order_services.map((item) => [
    item.service_catalog.name,
    item.description,
  ]);

  return (
    <div className="sd-card divide-y !py-1">
      <section aria-label="Zlecenie" className="space-y-3 py-3">
        <p data-testid="order-technician" className="font-semibold">
          Technik: {order.technician?.name ?? "brak"}
        </p>
        {CLOSED.includes(order.status) ? (
          <p className="text-muted-foreground text-sm">
            Zlecenie jest zamknięte, nie można zmienić technika.
          </p>
        ) : (
          <TechnicianForm
            orderId={order.id}
            current={order.assigned_technician ?? ""}
            employees={employees}
          />
        )}
        <DetailsEditor
          orderId={order.id}
          priority={order.priority}
          dueDate={order.due_date}
          editable={!CLOSED.includes(order.status)}
        />
      </section>
      <Fold id="urzadzenie" title="Urządzenie i akcesoria">
        <DeviceEditor orderId={order.id} device={order.devices} editable />
      </Fold>
      <Fold title="Klient">
        <p>
          <Link href={`/klienci/${customer.id}`} className="break-all underline">
            {displayName(customer)}
          </Link>
        </p>
        <Rows
          rows={[
            ["Telefon", customer.phone ?? "brak"],
            ["E-mail", customer.email ?? "brak"],
          ]}
        />
        <p>Wcześniejsze zlecenia: {Math.max((counts[customer.id] ?? 1) - 1, 0)}</p>
      </Fold>
      <Fold title="Usługi i części">
        <Details
          sections={[
            { title: "Usługi", rows: services },
            ...(parts.length > 0 ? [{ title: "Części", rows: parts }] : []),
          ]}
        />
      </Fold>
      <Fold title="Przyjęcie">
        <Rows
          rows={[
            ["Data przyjęcia", received.format(new Date(order.received_at))],
            ["Osoba przyjmująca", order.receiver.name],
          ]}
        />
      </Fold>
      {times && (
        <Fold id="czasy" title="Czasy">
          <Times times={times} sessions={sessions} logs={order.work_logs} />
        </Fold>
      )}
      <Fold id="dla-klienta" title="Dla klienta">
        <CustomerSection
          orderId={order.id}
          status={order.status}
          messages={order.customer_messages}
          closed={CLOSED.includes(order.status)}
        />
      </Fold>
      <Fold id="dokumenty" title="Dokumenty" open>
        <Documents order={order} />
      </Fold>
    </div>
  );
}

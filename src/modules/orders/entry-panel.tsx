import Link from "next/link";
import { fullName } from "@/modules/customers/display-name";
import { ACCESSORIES } from "@/modules/devices/options";
import { ReportForm } from "@/modules/diagnostics/report-form";
import { PrintPicker } from "@/modules/documents/print-picker";
import { QualityForm, ReleaseForm } from "@/modules/documents/release-forms";
import { WorkLogForm } from "@/modules/work-logs/log-form";
import type { Order } from "./queries";
import type { EntryForm } from "./stage";

type Person = { id: string; name: string };

function Form({
  order,
  form,
  popraw,
  employees,
}: {
  order: Order;
  form: EntryForm;
  popraw?: string;
  /** Tylko aktywni (D3). */
  employees: Person[];
}) {
  const technician = employees.some((person) => person.id === order.assigned_technician)
    ? order.assigned_technician!
    : "";
  if (form === "praca") {
    return (
      <WorkLogForm
        key={popraw ?? ""}
        orderId={order.id}
        employees={employees}
        technician={technician}
        logs={order.work_logs}
        corrects={popraw}
      />
    );
  }
  if (form === "diagnoza") {
    return (
      <ReportForm
        key={popraw ?? ""}
        orderId={order.id}
        employees={employees}
        technician={technician}
        latest={order.diagnostics[0]}
        correct={popraw !== undefined && popraw === order.diagnostics[0]?.id}
      />
    );
  }
  if (form === "kontrola") return <QualityForm orderId={order.id} employees={employees} />;
  const returning = order.status === "cancelled" || order.status === "uneconomical";
  return (
    <ReleaseForm
      orderId={order.id}
      title={returning ? "Zwrot sprzętu" : "Wydanie sprzętu"}
      returning={returning}
      employees={employees}
      recipient={fullName(order.customers)}
      accessories={ACCESSORIES[order.devices.type].filter((item) =>
        order.devices.accessories.includes(item.code),
      )}
      other={order.devices.accessories_other}
      picker={
        <PrintPicker
          logs={order.work_logs}
          points={order.note_points}
          messages={order.customer_messages}
          report={order.diagnostics[0]}
        />
      }
    />
  );
}

/** Formularz otwarty z adresu (`?formularz=`). */
export function EntryPanel(props: React.ComponentProps<typeof Form>) {
  return (
    <div id="formularz" className="scroll-mt-4 space-y-1">
      <Form {...props} />
      <Link
        href={`/zlecenia/${props.order.id}`}
        scroll={false}
        className="inline-flex min-h-11 items-center text-sm underline"
      >
        Zamknij formularz
      </Link>
    </div>
  );
}

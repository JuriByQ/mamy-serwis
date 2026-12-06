import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/require-staff";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABELS, type OrderStatus } from "@/modules/orders/status";

export const metadata: Metadata = { title: "Usunięte zlecenia" };

const moment = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});

type Row = {
  id: string;
  order_number: string;
  status: OrderStatus;
  deleted_at: string;
  deletion_reason: string;
  customer_name: string;
  device_name: string;
};

/** D38: usunięte zlecenia widzi i przywraca tylko admin. */
export default async function DeletedOrdersPage() {
  const { isAdmin } = await requireStaff();
  if (!isAdmin) redirect("/zlecenia");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("deleted_order_list")
    .select("id, order_number, status, deleted_at, deletion_reason, customer_name, device_name")
    .order("deleted_at", { ascending: false })
    .limit(200);
  // Przed migracją widoku nie ma: lista jest wtedy pusta, a reszta aplikacji działa.
  const rows = error ? [] : (data as Row[]);

  return (
    <section className="max-w-5xl">
      <p className="text-muted-foreground text-[12.5px]">
        <Link href="/zlecenia" className="underline">
          ← Zlecenia
        </Link>
      </p>
      <h1 className="text-[23px]">Usunięte zlecenia</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Zlecenia zostają w bazie z historią. Otwórz zlecenie, aby je przywrócić.
      </p>
      {rows.length === 0 ? (
        <p className="sd-card mt-4 text-sm">Brak usuniętych zleceń.</p>
      ) : (
        <ul aria-label="Usunięte zlecenia" className="bg-card mt-4 divide-y rounded-xl border">
          {rows.map((row) => (
            <li key={row.id} className="px-4 py-3 text-sm">
              <Link href={`/zlecenia/${row.id}`} className="font-semibold underline">
                {row.order_number}
              </Link>{" "}
              · {row.customer_name} · {row.device_name}
              <p className="text-muted-foreground">
                {STATUS_LABELS[row.status]} · usunięto {moment.format(new Date(row.deleted_at))}
              </p>
              <p className="break-words whitespace-pre-wrap">Powód: {row.deletion_reason}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

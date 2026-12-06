import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateCustomer } from "@/modules/customers/actions";
import { ChangeList } from "@/modules/customers/change-list";
import { CustomerForm } from "@/modules/customers/customer-form";
import { displayName } from "@/modules/customers/display-name";
import { getCustomer, listCustomerChanges } from "@/modules/customers/queries";

export const metadata: Metadata = { title: "Klient" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await getCustomer(id);
  if (!customer) notFound();
  const changes = await listCustomerChanges(customer.id);

  return (
    <section>
      <Link href="/klienci" className="text-sm underline">
        ← Klienci
      </Link>
      <h1 className="mt-2 text-2xl font-semibold break-all">{displayName(customer)}</h1>
      <Link href={`/zlecenia/nowe?klient=${customer.id}`} className="mt-2 inline-block underline">
        Nowe zlecenie dla tego klienta
      </Link>
      <CustomerForm
        key={customer.id}
        action={updateCustomer.bind(null, customer.id)}
        initial={{
          first_name: customer.first_name ?? "",
          last_name: customer.last_name ?? "",
          phone: customer.phone ?? "",
          email: customer.email ?? "",
          notes: customer.notes ?? "",
        }}
      />
      {changes && <ChangeList changes={changes} />}
    </section>
  );
}

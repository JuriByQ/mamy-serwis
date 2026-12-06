import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/require-staff";
import { updateCustomer } from "@/modules/customers/actions";
import { AnonymizeDialog } from "@/modules/customers/anonymize-dialog";
import { ChangeList } from "@/modules/customers/change-list";
import { CustomerForm } from "@/modules/customers/customer-form";
import { displayName } from "@/modules/customers/display-name";
import {
  getCustomer,
  isCustomerAnonymized,
  listCustomerChanges,
} from "@/modules/customers/queries";

export const metadata: Metadata = { title: "Klient" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ isAdmin }, customer] = await Promise.all([requireStaff(), getCustomer(id)]);
  if (!customer) notFound();
  const [changes, anonymized] = await Promise.all([
    listCustomerChanges(customer.id),
    isCustomerAnonymized(customer.id),
  ]);

  return (
    <section>
      <Link href="/klienci" className="text-sm underline">
        ← Klienci
      </Link>
      <h1 className="mt-2 text-2xl font-semibold break-all">{displayName(customer)}</h1>
      {anonymized ? (
        <p role="status" className="sd-card mt-3 text-sm">
          Dane osobowe tego klienta zostały zanonimizowane. Karty nie można już edytować.
        </p>
      ) : (
        <>
          <Link
            href={`/zlecenia/nowe?klient=${customer.id}`}
            className="mt-2 inline-block underline"
          >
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
          {isAdmin && (
            <div className="mt-4">
              <AnonymizeDialog customerId={customer.id} />
            </div>
          )}
        </>
      )}
      {changes && <ChangeList changes={changes} />}
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { createCustomer } from "@/modules/customers/actions";
import { CustomerForm } from "@/modules/customers/customer-form";

export const metadata: Metadata = { title: "Nowy klient" };

export default function NewCustomerPage() {
  return (
    <section>
      <Link href="/klienci" className="text-sm underline">
        ← Baza klientów
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nowy klient</h1>
      <CustomerForm
        action={createCustomer}
        initial={{ first_name: "", last_name: "", phone: "", email: "", notes: "" }}
      />
    </section>
  );
}

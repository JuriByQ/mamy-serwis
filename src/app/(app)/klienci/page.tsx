import type { Metadata } from "next";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { field } from "@/lib/field";
import { displayName, extraPhone } from "@/modules/customers/display-name";
import { LIST_LIMIT, listCustomers } from "@/modules/customers/queries";

export const metadata: Metadata = { title: "Baza klientów" };

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const customers = await listCustomers(query);

  return (
    <section className="max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Baza klientów</h1>
        <Link href="/klienci/nowy" className={buttonVariants({ className: "min-h-11" })}>
          Nowy klient
        </Link>
      </div>
      <form className="mt-4 flex items-end gap-2" role="search">
        <label className="grow text-sm font-medium">
          Szukaj po nazwisku, imieniu, e-mailu lub telefonie
          <input className={field} type="search" name="q" defaultValue={query} key={query} />
        </label>
        <Button type="submit" className="min-h-11">
          Szukaj
        </Button>
      </form>
      {customers.length === 0 ? (
        <p className="text-muted-foreground mt-6">
          {query ? "Nikogo nie znaleziono." : "Nie ma jeszcze klientów."}
        </p>
      ) : (
        <ul className="mt-6 divide-y rounded-md border">
          {customers.map((customer) => (
            <li key={customer.id}>
              <Link
                href={`/klienci/${customer.id}`}
                className="hover:bg-muted flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-2"
              >
                <span className="font-medium break-all">{displayName(customer)}</span>
                <span className="text-muted-foreground">
                  {extraPhone(displayName(customer), customer.phone)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {customers.length === LIST_LIMIT && (
        <p className="text-muted-foreground mt-2 text-sm">
          Pokazano pierwsze {LIST_LIMIT} pozycji. Zawęź wyszukiwanie.
        </p>
      )}
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { RememberList } from "@/modules/orders/back-link";
import type { Filters, View } from "@/modules/orders/filters";
import { countOrders, listOrders } from "@/modules/orders/list";
import { OrderList } from "@/modules/orders/order-list";
import { ordersHref } from "@/modules/orders/views";

export const metadata: Metadata = { title: "Dziś" };

const CARDS: { title: string; view: View; tone?: string }[] = [
  { title: "Po terminie", view: "przeterminowane", tone: "text-tone-red-foreground" },
  { title: "Bez technika", view: "nieprzypisane" },
  { title: "Do odbioru", view: "odbior", tone: "text-tone-green-foreground" },
  { title: "Otwarte", view: "otwarte" },
];
const LISTS: { title: string; view: View; id: string }[] = [
  { title: "Wymaga reakcji", view: "reakcja", id: "attention" },
  { title: "W toku", view: "wtoku", id: "progress" },
];
const RECEIVED: { title: string; view: View }[] = [
  { title: "Przyjęte dzisiaj", view: "dzis" },
  { title: "Przyjęte w miesiącu", view: "miesiac" },
];

const SHOWN = 10;

const href = (view: View) => ordersHref({ q: "" } as Filters, "lista", { view });
const today = new Intl.DateTimeFormat("pl-PL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/Warsaw",
});

export default async function TodayPage() {
  const [counts, received, lists] = await Promise.all([
    Promise.all(CARDS.map((card) => countOrders({ view: card.view }))),
    Promise.all(RECEIVED.map((item) => countOrders({ view: item.view }))),
    Promise.all(
      LISTS.map((list) => listOrders({ q: "", view: list.view }, { queue: true, limit: SHOWN })),
    ),
  ]);

  return (
    <section className="max-w-[1008px]">
      <RememberList />
      <h1 className="text-[23px]">Dziś</h1>
      <p className="text-muted-foreground first-letter:uppercase">{today.format(new Date())}</p>
      <div className="my-5 grid grid-cols-2 gap-3 min-[820px]:grid-cols-4">
        {CARDS.map((card, index) => (
          <Link key={card.view} href={href(card.view)} className="sd-card hover:bg-muted block">
            <span className="text-muted-foreground block">{card.title}</span>{" "}
            <span className={`block text-3xl font-semibold ${card.tone ?? ""}`}>
              {counts[index]}
            </span>
          </Link>
        ))}
      </div>
      {LISTS.map((list, index) => (
        <section key={list.view} aria-labelledby={list.id} className="mt-5">
          <h2 id={list.id} className="text-muted-foreground text-[13px] font-semibold">
            {list.title}
          </h2>
          <OrderList orders={lists[index]!} limit={Infinity} />
          {lists[index]!.length > 0 && (
            <Link href={href(list.view)} className="inline-flex min-h-11 items-center underline">
              Pokaż wszystkie
              <span className="sr-only">: {list.title}</span>
            </Link>
          )}
        </section>
      ))}
      <p className="text-muted-foreground mt-6 flex flex-wrap gap-x-5 text-[12.5px]">
        {RECEIVED.map((item, index) => (
          <Link
            key={item.view}
            href={href(item.view)}
            className="inline-flex min-h-11 items-center"
          >
            {item.title}: {received[index]}
          </Link>
        ))}
        <Link href="/zlecenia/statystyki" className="inline-flex min-h-11 items-center underline">
          Statystyki
        </Link>
      </p>
    </section>
  );
}

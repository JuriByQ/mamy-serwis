import type { SessionRow } from "@/modules/work-logs/sessions";
import type { Order } from "./queries";
import { orderSummary } from "./summary";

/** E7: kilka liczb o realizacji, żeby nie trzeba było czytać całego Przebiegu. */
export function OrderSummary({ order, sessions }: { order: Order; sessions: SessionRow[] }) {
  return (
    <section aria-label="Podsumowanie realizacji" className="sd-card">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:gap-x-6 lg:grid-cols-3">
        {orderSummary(order, sessions).map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground text-[12.5px]">{label}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

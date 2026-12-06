import type { Metadata } from "next";
import Link from "next/link";
import { priorityLabel } from "@/modules/orders/status";
import { formatDuration } from "@/modules/sla/sla";
import { getStats } from "@/modules/stats/queries";
import {
  PERIODS,
  breachText,
  byPriority,
  readPeriod,
  totals,
  type Period,
} from "@/modules/stats/stats";

export const metadata: Metadata = { title: "Statystyki" };

const time = (seconds: number | null) => (seconds === null ? "—" : formatDuration(seconds));

const th = "text-muted-foreground py-2 pr-4 text-left text-[12.5px] font-medium";
const td = "py-2 pr-4 align-top";

/** E8: statystyki widzi każdy pracownik. Trzy czasy zostają osobno: SLA, praca, kalendarz. */
export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const period: Period = readPeriod((await searchParams).okres);
  const stats = await getStats(period);
  const orders = stats ? byPriority(stats.orders) : [];
  const sum = totals(orders);

  return (
    <section className="max-w-[1008px] space-y-5">
      <header className="space-y-1">
        <p className="text-muted-foreground text-[12.5px]">
          <Link href="/zlecenia" className="underline">
            Zlecenia
          </Link>
        </p>
        <h1 className="text-[23px]">Statystyki</h1>
        <p className="text-muted-foreground">
          Zlecenia przyjęte w okresie: {PERIODS[period].label}. Usunięte zlecenia nie są liczone.
        </p>
      </header>

      <nav aria-label="Okres statystyk" className="flex flex-wrap gap-1.5">
        {(Object.entries(PERIODS) as [Period, (typeof PERIODS)[Period]][]).map(([key, item]) => (
          <Link
            key={key}
            href={`/zlecenia/statystyki?okres=${key}`}
            aria-current={key === period ? "true" : undefined}
            className="sd-chip"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {!stats ? (
        <p role="status" className="sd-card">
          Statystyki nie są jeszcze dostępne w tej bazie.
        </p>
      ) : orders.length === 0 ? (
        <p role="status" className="sd-card">
          W tym okresie nie przyjęto żadnego zlecenia.
        </p>
      ) : (
        <>
          <section aria-labelledby="st-sla" className="sd-card space-y-2">
            <h2 id="st-sla" className="font-semibold">
              Czas SLA
            </h2>
            <p className="text-muted-foreground text-sm">
              Od przyjęcia do gotowości do odbioru, bez pauz. Przekroczenia tylko tam, gdzie
              ustalono limit w Ustawieniach.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Czas SLA według priorytetu">
                <thead>
                  <tr>
                    <th className={th}>Priorytet</th>
                    <th className={th}>Przyjęte</th>
                    <th className={th}>SLA zakończone</th>
                    <th className={th}>SLA trwa</th>
                    <th className={th}>Średni czas SLA</th>
                    <th className={th}>Przekroczone</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((row) => (
                    <tr key={row.priority} className="border-t">
                      <td className={td}>{priorityLabel(row.priority)}</td>
                      <td className={td}>{row.received}</td>
                      <td className={td}>{row.sla_finished}</td>
                      <td className={td}>{row.sla_running}</td>
                      <td className={td}>{time(row.avg_sla_seconds)}</td>
                      <td className={td}>{breachText(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm" data-testid="stats-sla-total">
              Razem przyjętych: {sum.received}. Przekroczone: {sum.breached} z {sum.withLimit} z
              ustalonym limitem.
            </p>
          </section>

          <section aria-labelledby="st-work" className="sd-card space-y-2">
            <h2 id="st-work" className="font-semibold">
              Czas pracy
            </h2>
            <p className="text-muted-foreground text-sm">
              Nakład to suma czasów techników. Dwóch techników po 30 minut to 60 minut, a nie czas
              SLA.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Średni nakład według priorytetu">
                <thead>
                  <tr>
                    <th className={th}>Priorytet</th>
                    <th className={th}>Średni nakład na zlecenie</th>
                    <th className={th}>Średni czas od przyjęcia do zamknięcia</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((row) => (
                    <tr key={row.priority} className="border-t">
                      <td className={td}>{priorityLabel(row.priority)}</td>
                      <td className={td}>{time(row.avg_work_seconds)}</td>
                      <td className={td}>{time(row.avg_calendar_seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {stats && (
        <section aria-labelledby="st-people" className="sd-card space-y-2">
          <h2 id="st-people" className="font-semibold">
            Technicy
          </h2>
          <p className="text-muted-foreground text-sm">
            Wpisy dziennika pracy z okresu (poprawiony wpis liczony raz) i sesje pomiaru rozpoczęte
            w okresie, bez odrzuconych.
          </p>
          {stats.technicians.length === 0 ? (
            <p role="status">Brak zapisanej pracy w tym okresie.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Praca techników">
                <thead>
                  <tr>
                    <th className={th}>Technik</th>
                    <th className={th}>Czas pracy</th>
                    <th className={th}>Zlecenia</th>
                    <th className={th}>Sesje</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.technicians.map((person) => (
                    <tr key={person.employee_id} className="border-t">
                      <td className={`${td} break-words`}>{person.name}</td>
                      <td className={td}>{time(person.work_seconds)}</td>
                      <td className={td}>{person.work_orders}</td>
                      <td className={td}>{person.sessions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </section>
  );
}

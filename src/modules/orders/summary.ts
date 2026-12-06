import { RESULTS } from "@/modules/diagnostics/results";
import { liveMessages, publishedMessages } from "@/modules/messages/messages";
import { activePoints } from "@/modules/notes/points";
import { formatDuration } from "@/modules/sla/sla";
import { ACTIVITIES, currentLogs } from "@/modules/work-logs/activities";
import { technicianTimes, type SessionRow } from "@/modules/work-logs/sessions";
import type { Order } from "./queries";

/** E7: podsumowanie realizacji u góry zlecenia; wszystko liczone z danych już na stronie. */
export function orderSummary(
  order: Pick<
    Order,
    "diagnostics" | "work_logs" | "note_points" | "customer_messages" | "documents"
  >,
  sessions: SessionRow[],
  now = Date.now(),
): [string, string][] {
  const latest = order.diagnostics[0];
  const people = technicianTimes(sessions, order.work_logs, now);
  const seconds = people.reduce((sum, person) => sum + person.seconds, 0);
  const sessionCount = people.reduce((sum, person) => sum + person.sessions, 0);
  const workers = people.filter((person) => person.seconds > 0 || person.sessions > 0).length;
  const notes = (Object.keys(ACTIVITIES) as (keyof typeof ACTIVITIES)[]).reduce(
    (sum, activity) => sum + activePoints(order.note_points, activity).length,
    0,
  );
  const live = liveMessages(order.customer_messages);
  const published = publishedMessages(order.customer_messages).length;
  const drafts = live.length - published;

  const work =
    seconds > 0 || sessionCount > 0
      ? `${formatDuration(seconds)} (technicy: ${workers}${sessionCount ? `, sesje: ${sessionCount}` : ""})`
      : "brak zapisanego czasu";
  const message =
    live.length === 0
      ? "brak"
      : [published && `opublikowane: ${published}`, drafts && `szkice: ${drafts}`]
          .filter(Boolean)
          .join(", ");

  return [
    ["Diagnoza", latest ? RESULTS[latest.result] : "brak"],
    ["Czas pracy", work],
    ["Wpisy w dzienniku", String(currentLogs(order.work_logs).length)],
    ["Punkty notatek", String(notes)],
    ["Komunikaty dla klienta", message],
    ["Dokumenty", String(order.documents.length)],
  ];
}

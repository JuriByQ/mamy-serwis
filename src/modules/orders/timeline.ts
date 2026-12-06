import type { Report } from "@/modules/diagnostics/results";
import { RESULTS } from "@/modules/diagnostics/results";
import { DOCUMENT_TITLES, type DocumentType } from "@/modules/documents/describe";
import type { CustomerMessage } from "@/modules/messages/messages";
import { activePoints, type NotePoint } from "@/modules/notes/points";
import { ACTIVITIES, formatMinutes, type WorkLog } from "@/modules/work-logs/activities";
import { PAUSE_REASONS, type SlaPause } from "@/modules/sla/sla";
import { formatDuration } from "@/modules/sla/sla";
import { segmentRows, type SessionRow } from "@/modules/work-logs/sessions";
import { STATUS_LABELS, type OrderStatus } from "./status";

type Employee = { name: string };

/** Dane zlecenia potrzebne do historii; spełnia je `Order`. */
export type TimelineSource = {
  status: OrderStatus;
  receiver: Employee;
  order_status_history: {
    id: number;
    from_status: OrderStatus | null;
    to_status: OrderStatus;
    reason: string | null;
    created_at: string;
  }[];
  order_assignments: {
    id: number;
    assigned_at: string;
    unassigned_at: string | null;
    employees: Employee;
  }[];
  diagnostics: Pick<
    Report,
    "id" | "result" | "findings" | "corrects_id" | "created_at" | "employees"
  >[];
  work_logs: WorkLog[];
  note_points: NotePoint[];
  customer_messages: CustomerMessage[];
  sla_pauses?: SlaPause[];
  /** E6/E7: sesje pomiaru czasu z odcinkami; brak, gdy tabeli jeszcze nie ma. */
  work_sessions?: SessionRow[];
  /** E4: usunięte zlecenie (widzi je tylko admin). */
  deletion?: { deleted_at: string; reason: string } | null;
  quality_checks: {
    id: string;
    passed: boolean;
    notes: string | null;
    created_at: string;
    employees: Employee;
  }[];
  order_releases: {
    id: string;
    released_at: string;
    recipient_name: string;
    notes: string | null;
    employees: Employee;
  } | null;
  documents: { id: string; type: DocumentType; version: number; created_at: string }[];
};

// Zdarzenia z jednej transakcji mają zwykle ten sam czas (`now()`), wtedy decyduje rodzaj.
const RANK = {
  intake: 0,
  quality: 1,
  release: 2,
  status: 3,
  sla: 3.5,
  technician: 4,
  diagnosis: 5,
  work: 6,
  session: 6.5,
  note: 7,
  client: 8,
  document: 9,
  deletion: 10,
} as const;

export type EventKind = keyof typeof RANK;
export type TimelineEvent = {
  key: string;
  kind: EventKind;
  /** Identyfikator wiersza, z którego pochodzi zdarzenie. */
  sourceId: string;
  at: string;
  title: string;
  detail: string | null;
};

/** Czas w mikrosekundach: `Date` gubi je poniżej milisekundy. */
const micros = (value: string) => {
  const fraction = /\.(\d+)/.exec(value)?.[1] ?? "";
  const seconds = Math.floor(Date.parse(value) / 1000);
  return seconds * 1_000_000 + Number(fraction.padEnd(6, "0").slice(0, 6));
};

/** D26: wszystkie zdarzenia zlecenia od najstarszego. */
export function timeline(order: TimelineSource): TimelineEvent[] {
  const events: (TimelineEvent & { order: number })[] = [];
  const add = (
    kind: EventKind,
    id: string | number,
    at: string,
    title: string,
    detail: string | null = null,
    order = micros(at),
  ) => {
    const key = `${kind}-${id}`;
    events.push({ kind, order, key, sourceId: String(id), at, title, detail: detail || null });
  };

  for (const entry of order.order_status_history) {
    if (!entry.from_status) {
      const title = `Przyjęcie (przyjął: ${order.receiver.name})`;
      add("intake", entry.id, entry.created_at, title, entry.reason);
    } else {
      const title = `Status: ${STATUS_LABELS[entry.from_status]} → ${STATUS_LABELS[entry.to_status]}`;
      add("status", entry.id, entry.created_at, title, entry.reason);
    }
  }

  // SLA: wstrzymanie i wznowienie. Wznowienia przy zamknięciu zlecenia pomijamy, bo SLA kończy się.
  for (const pause of order.sla_pauses ?? []) {
    add(
      "sla",
      `${pause.id}`,
      pause.paused_at,
      `SLA wstrzymane: ${PAUSE_REASONS[pause.pause_reason]}`,
    );
    if (!pause.resumed_at) continue;
    const ended = order.order_status_history.some(
      (entry) =>
        entry.created_at === pause.resumed_at &&
        (entry.to_status === "cancelled" || entry.to_status === "uneconomical"),
    );
    if (!ended) add("sla", `${pause.id}-end`, pause.resumed_at, "SLA wznowione");
  }

  for (const entry of order.order_assignments) {
    const { name } = entry.employees;
    add("technician", entry.id, entry.assigned_at, `Technik: ${name}`);
    const end = entry.unassigned_at;
    if (!end) continue;
    // Zmiana technika zamyka stary wpis i w tej samej chwili otwiera nowy.
    const replaced = order.order_assignments.some((next) => {
      const gap = Date.parse(next.assigned_at) - Date.parse(end);
      return next.id !== entry.id && gap >= 0 && gap < 1000;
    });
    if (!replaced) add("technician", `${entry.id}-end`, end, `Technik zdjęty: ${name}`);
  }

  for (const report of order.diagnostics) {
    const prefix = report.corrects_id ? "Diagnostyka, korekta" : "Diagnostyka";
    const title = `${prefix}: ${RESULTS[report.result]} (${report.employees.name})`;
    add("diagnosis", report.id, report.created_at, title, report.findings);
  }

  // Odcinki pomiaru: jedno zdarzenie na odcinek. Czas sprzed zapisu odcinków nie ma prawdziwych godzin.
  const sessions = order.work_sessions ?? [];
  for (const segment of segmentRows(sessions)) {
    if (segment.historical) continue;
    const owner = sessions.find((session) => segment.key.startsWith(`${session.id}-`));
    const discarded = owner ? owner.closed_at !== null && owner.work_log_id === null : false;
    const end = segment.endedAt ? Date.parse(segment.endedAt) : null;
    const length = end
      ? `trwał ${formatDuration((end - Date.parse(segment.startedAt)) / 1000)}`
      : "trwa";
    add(
      "session",
      segment.key,
      segment.startedAt,
      `Pomiar: ${segment.name}, ${ACTIVITIES[segment.activity]}${discarded ? " (odrzucony)" : ""}`,
      length,
    );
  }

  for (const log of order.work_logs) {
    const prefix = log.corrects_id ? "Dziennik, korekta" : "Dziennik";
    const time = log.minutes ? `, ${formatMinutes(log.minutes)}` : "";
    const title = `${prefix}: ${ACTIVITIES[log.activity]}${time} (${log.employees.name})`;
    add("work", log.id, log.created_at, title, log.description);
  }

  // Jedno zdarzenie na czynność, w chwili ostatniego aktywnego punktu; wycofanie to osobne zdarzenie.
  for (const activity of Object.keys(ACTIVITIES) as (keyof typeof ACTIVITIES)[]) {
    const active = activePoints(order.note_points, activity);
    const last = active.at(-1);
    if (!last) continue;
    const detail = active.map((point) => `• ${point.body}`).join("\n");
    add("note", activity, last.created_at, `Notatka: ${ACTIVITIES[activity]}`, detail);
  }
  for (const point of order.note_points) {
    if (!point.withdrawn_at) continue;
    const title = `Wycofano punkt notatki: ${ACTIVITIES[point.activity]}`;
    add("note", `withdrawn-${point.id}`, point.withdrawn_at, title, point.body);
  }

  // Komunikaty dla klienta: osobne zdarzenia szkicu, publikacji i wycofania każdej wersji.
  for (const message of order.customer_messages) {
    const draft = message.corrects_id ? "poprawka (szkic)" : "szkic";
    add("client", message.id, message.created_at, `Komunikat dla klienta: ${draft}`, message.body);
    if (message.published_at) {
      add(
        "client",
        `${message.id}-published`,
        message.published_at,
        "Komunikat dla klienta: opublikowano",
        message.body,
      );
    }
    if (message.withdrawn_at) {
      add(
        "client",
        `${message.id}-withdrawn`,
        message.withdrawn_at,
        "Komunikat dla klienta: wycofano",
        message.body,
      );
    }
  }

  for (const check of order.quality_checks) {
    const result = check.passed ? "zaliczona" : "niezaliczona";
    const title = `Kontrola jakości: ${result} (${check.employees.name})`;
    // Kontrola ma zegar `clock_timestamp()`, a wywołana przez nią zmiana statusu `now()`.
    const caused = order.order_status_history
      .filter((entry) => entry.from_status === "quality_check")
      .map((entry) => micros(entry.created_at))
      .find((time) => time <= micros(check.created_at) && micros(check.created_at) - time < 1e6);
    add("quality", check.id, check.created_at, title, check.notes, caused);
  }

  const release = order.order_releases;
  if (release) {
    const returned = order.status === "cancelled" || order.status === "uneconomical";
    const kind = returned ? "Zwrot sprzętu" : "Wydanie";
    const title = `${kind} (wydał: ${release.employees.name}, odebrał: ${release.recipient_name})`;
    add("release", release.id, release.released_at, title, release.notes);
  }

  for (const document of order.documents) {
    const title = `Dokument: ${DOCUMENT_TITLES[document.type]}, wersja ${document.version}`;
    add("document", document.id, document.created_at, title);
  }

  if (order.deletion) {
    add("deletion", "order", order.deletion.deleted_at, "Zlecenie usunięte", order.deletion.reason);
  }

  return events
    .sort((a, b) => a.order - b.order || RANK[a.kind] - RANK[b.kind])
    .map(({ key, kind, sourceId, at, title, detail }) => ({
      key,
      kind,
      sourceId,
      at,
      title,
      detail,
    }));
}

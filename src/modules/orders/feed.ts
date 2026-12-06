import { timeline, type EventKind, type TimelineEvent, type TimelineSource } from "./timeline";

export const FEED_FILTERS = {
  diagnozy: "Diagnozy",
  prace: "Prace",
  notatki: "Notatki",
  klient: "Klient",
  zmiany: "Zmiany",
} as const;
export type FeedFilter = keyof typeof FEED_FILTERS;

export const readFeedFilter = (value: unknown): FeedFilter | undefined =>
  typeof value === "string" && Object.hasOwn(FEED_FILTERS, value)
    ? (value as FeedFilter)
    : undefined;

const filterOf = (kind: EventKind): FeedFilter =>
  kind === "diagnosis"
    ? "diagnozy"
    : kind === "work" || kind === "session"
      ? "prace"
      : kind === "note"
        ? "notatki"
        : kind === "client"
          ? "klient"
          : "zmiany";

/** „Przebieg” zlecenia: oś czasu, domyślnie od najnowszego. */
export function feed(
  source: TimelineSource,
  { filter, oldestFirst }: { filter?: FeedFilter; oldestFirst?: boolean } = {},
): TimelineEvent[] {
  const events = timeline(source).filter((event) => !filter || filterOf(event.kind) === filter);
  return oldestFirst ? events : events.reverse();
}

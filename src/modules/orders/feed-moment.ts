const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pl-PL", { ...options, timeZone: "Europe/Warsaw" });

const day = format({ day: "numeric", month: "numeric", year: "numeric" });
const year = format({ year: "numeric" });
const short = format({ day: "numeric", month: "short" });
const full = format({ day: "numeric", month: "short", year: "numeric" });
const time = format({ hour: "2-digit", minute: "2-digit" });

/** Krótki czas zdarzenia w „Przebiegu”: „dziś 12:10”, „5 gru 16:40”. */
export function feedMoment(at: string, now = new Date()) {
  const date = new Date(at);
  const label =
    day.format(date) === day.format(now)
      ? "dziś"
      : (year.format(date) === year.format(now) ? short : full).format(date);
  return `${label} ${time.format(date)}`;
}

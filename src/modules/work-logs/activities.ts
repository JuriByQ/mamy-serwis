export const ACTIVITIES = {
  diagnostics: "Diagnostyka",
  repair: "Naprawa",
  part_replacement: "Wymiana podzespołu",
  testing: "Testowanie",
  os_installation: "Instalacja systemu",
  configuration: "Konfiguracja",
  data_recovery: "Odzyskiwanie danych",
  other: "Inne",
} as const;
export type Activity = keyof typeof ACTIVITIES;

export type WorkLog = {
  id: string;
  activity: Activity;
  description: string;
  minutes: number | null;
  corrects_id: string | null;
  created_at: string;
  employees: { name: string };
};

type Linked = { id: string; corrects_id: string | null; created_at: string };

/** Wpisy bez nowszej korekty, w kolejności pierwotnych prac (tak też są drukowane). */
export function currentLogs<T extends Linked>(logs: readonly T[]): T[] {
  const byId = new Map(logs.map((log) => [log.id, log]));
  const corrected = new Set(logs.map((log) => log.corrects_id));
  const started = (log: T): string => {
    const previous = log.corrects_id ? byId.get(log.corrects_id) : undefined;
    return previous ? started(previous) : log.created_at;
  };
  return logs
    .filter((log) => !corrected.has(log.id))
    .sort((a, b) => Date.parse(started(a)) - Date.parse(started(b)));
}

export function formatMinutes(total: number) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} godz.` : `${hours} godz. ${minutes} min`;
}

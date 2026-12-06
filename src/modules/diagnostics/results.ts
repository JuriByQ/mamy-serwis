export const RESULTS = {
  repairable: "Możliwa naprawa",
  not_repairable: "Brak możliwości naprawy",
  no_fault_found: "Nie stwierdzono usterki",
  data_recovery_required: "Wymagane odzyskiwanie danych",
  further_diagnostics_required: "Wymagana dalsza diagnostyka",
} as const;
export type DiagnosticResult = keyof typeof RESULTS;

export const TEXTS = [
  ["symptoms", "Objawy"],
  ["tests_performed", "Wykonane testy"],
  ["findings", "Ustalenia"],
  ["recommendations", "Rekomendacje"],
] as const;
export type ReportTexts = Record<(typeof TEXTS)[number][0], string>;

export type Report = ReportTexts & {
  id: string;
  result: DiagnosticResult;
  corrects_id: string | null;
  created_at: string;
  employees: { name: string };
};

/** D21: opisy są opcjonalne, puste pomijamy. */
export const describeReport = (report: ReportTexts): [string, string][] =>
  TEXTS.filter(([name]) => report[name]).map(([name, label]) => [label, report[name]]);

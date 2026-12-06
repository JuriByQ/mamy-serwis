import type { Section } from "@/components/details";
import { fullName } from "@/modules/customers/display-name";
import { describeDevice, type DeviceRow } from "@/modules/devices/describe";
import { ACCESSORIES } from "@/modules/devices/options";
import { describeParts } from "@/modules/intake/describe-part";
import { STATUS_LABELS, type OrderStatus } from "@/modules/orders/status";
import { ACTIVITIES, formatMinutes, type Activity } from "@/modules/work-logs/activities";

export const DOCUMENT_TITLES = {
  intake: "Potwierdzenie przyjęcia",
  release: "Potwierdzenie wydania",
} as const;
export type DocumentType = keyof typeof DOCUMENT_TITLES;

/** Kopia danych zapisana w `documents.snapshot`; buduje ją baza. */
export type Snapshot = {
  order_number: string;
  received_at: string;
  issued_at: string;
  status: OrderStatus;
  fault_description: string;
  received_by: string;
  customer: {
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    email: string | null;
  };
  device: DeviceRow;
  services: { name: string; description: string }[];
  parts: Parameters<typeof describeParts>[0];
  release: {
    released_at: string;
    released_by: string;
    recipient_name: string;
    returned_accessories: string[];
    returned_other: boolean;
    notes: string | null;
  } | null;
  quality_check: { employee: string; created_at: string; notes: string | null } | null;
  return_reason: string | null;
  /** D24, tylko wydanie: wybrane kroki z dziennika. Starsze dokumenty nie mają tych pól. */
  work?: { activity: Activity; description?: string; minutes?: number }[];
  diagnosis?: { findings?: string; recommendations?: string };
  /** U4: zaznaczone notatki czynności (treść punktów). Starsze dokumenty nie mają tego pola. */
  notes?: { activity: Activity; points: string[] }[];
  /** E2b: opublikowane komunikaty dla klienta wybrane na wydruk. */
  messages?: string[];
};

export const NOTES_TITLE = "Notatki serwisu";
export const MESSAGES_TITLE = "Informacje dla klienta";

const when = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});
export const formatMoment = (iso: string) => when.format(new Date(iso));

const filled = (rows: [string, string | null | undefined][]) =>
  rows.filter((row): row is [string, string] => Boolean(row[1]));

function customer({ customer: person }: Snapshot): Section {
  return {
    title: "Klient",
    rows: filled([
      ["Imię i nazwisko", fullName(person)],
      ["Telefon", person.phone],
      ["E-mail", person.email],
    ]),
  };
}

const works = (title: string, snapshot: Snapshot): Section => ({
  title,
  rows: snapshot.services.map((item) => [item.name, item.description]),
});

function intake(snapshot: Snapshot): Section[] {
  const sections: Section[] = [
    {
      title: "Przyjęcie",
      rows: [
        ["Data przyjęcia", formatMoment(snapshot.received_at)],
        ["Osoba przyjmująca", snapshot.received_by],
      ],
    },
    customer(snapshot),
    {
      title: "Urządzenie",
      // „Uwagi” przy urządzeniu są wewnętrzne i nie trafiają na wydruk.
      rows: describeDevice(snapshot.device).filter(([label]) => label !== "Uwagi"),
    },
    { title: "Zgłoszenie", rows: [["Opis usterki", snapshot.fault_description]] },
    works("Usługi", snapshot),
  ];
  const parts = describeParts(snapshot.parts);
  if (parts.length > 0) sections.push({ title: "Części", rows: parts });
  return sections;
}

function chosen({ work = [], diagnosis = {}, notes = [], messages = [] }: Snapshot): Section[] {
  const steps: [string, string][] = work.map((step) => [
    ACTIVITIES[step.activity],
    [step.description, step.minutes && `Czas: ${formatMinutes(step.minutes)}`]
      .filter(Boolean)
      .join("\n") || "wykonano",
  ]);
  const findings = filled([
    ["Ustalenia", diagnosis.findings],
    ["Rekomendacje", diagnosis.recommendations],
  ]);
  const written: [string, string][] = notes.map((note) => [
    ACTIVITIES[note.activity],
    note.points.map((point) => `• ${point}`).join("\n"),
  ]);
  return [
    { title: "Diagnoza", rows: findings },
    { title: "Wykonane prace", rows: steps },
    { title: NOTES_TITLE, rows: written },
    {
      title: MESSAGES_TITLE,
      rows: messages.map((message): [string, string] => ["Komunikat", message]),
    },
  ].filter((section) => section.rows.length > 0);
}

function release(snapshot: Snapshot): Section[] {
  const data = snapshot.release!;
  const { device, quality_check: quality } = snapshot;
  const accessories = ACCESSORIES[device.type].filter((item) =>
    device.accessories.includes(item.code),
  );
  const returned = accessories
    .filter((item) => data.returned_accessories.includes(item.code))
    .map((item) => item.label);
  const missing = accessories
    .filter((item) => !data.returned_accessories.includes(item.code))
    .map((item) => item.label);
  if (device.accessories_other) {
    (data.returned_other ? returned : missing).push(device.accessories_other);
  }
  const completed = snapshot.status === "completed";

  const sections: Section[] = [
    {
      title: "Wydanie",
      rows: filled([
        ["Data przyjęcia", formatMoment(snapshot.received_at)],
        ["Data wydania", formatMoment(data.released_at)],
        [
          "Powód zwrotu",
          completed
            ? null
            : [STATUS_LABELS[snapshot.status], snapshot.return_reason].filter(Boolean).join(": "),
        ],
        ["Osoba wydająca", data.released_by],
        ["Osoba odbierająca", data.recipient_name],
      ]),
    },
    customer(snapshot),
    {
      title: "Urządzenie",
      rows: describeDevice(device).filter(([label]) =>
        ["Typ", "Producent", "Model", "Numer seryjny", "Numer seryjny lub IMEI"].includes(label),
      ),
    },
    works(completed ? "Zlecone usługi" : "Zgłoszone usługi", snapshot),
    ...chosen(snapshot),
  ];
  if (quality) {
    sections.push({
      title: "Kontrola jakości",
      rows: filled([
        ["Wynik", `pozytywny (${quality.employee})`],
        ["Uwagi z kontroli", quality.notes],
      ]),
    });
  }
  sections.push({
    title: "Odbiór",
    rows: filled([
      ["Zwrócone akcesoria", returned.join(", ") || "brak"],
      ["Nie zwrócono", missing.join(", ")],
      ["Uwagi", data.notes],
      ["Potwierdzenie", "Potwierdzam odbiór sprzętu."],
    ]),
  });
  return sections;
}

export function describeDocument(type: DocumentType, snapshot: Snapshot) {
  return {
    title: DOCUMENT_TITLES[type],
    sections: type === "intake" ? intake(snapshot) : release(snapshot),
    signatures:
      type === "intake"
        ? ["Podpis klienta", "Podpis osoby przyjmującej"]
        : ["Podpis osoby odbierającej", "Podpis osoby wydającej"],
  };
}

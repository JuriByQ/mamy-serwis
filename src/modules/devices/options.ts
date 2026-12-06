export type DeviceType = "laptop" | "desktop" | "gpu" | "smartphone";

export const DEVICE_TYPES: readonly { value: DeviceType; label: string }[] = [
  { value: "laptop", label: "Laptop" },
  { value: "desktop", label: "Komputer stacjonarny" },
  { value: "gpu", label: "Karta graficzna" },
  { value: "smartphone", label: "Smartfon" },
];

export const DATA_POLICIES = [
  { value: "preserve", label: "Zachować dane" },
  { value: "erase_allowed", label: "Można usunąć dane" },
  { value: "not_applicable", label: "Nie dotyczy" },
] as const;

export const TEXT_FIELDS = [
  "producer",
  "model",
  "serial_number",
  "cpu",
  "gpu",
  "motherboard",
  "ram",
  "psu",
  "disk",
  "operating_system",
] as const;
export type TextField = (typeof TEXT_FIELDS)[number];

export const FIELD_LABELS: Record<TextField, string> = {
  producer: "Producent",
  model: "Model",
  serial_number: "Numer seryjny",
  cpu: "CPU",
  gpu: "GPU",
  motherboard: "Płyta główna",
  ram: "RAM",
  psu: "Zasilacz",
  disk: "Dysk",
  operating_system: "System operacyjny",
};

const identity = ["producer", "model", "serial_number"] as const;

export const FIELDS: Record<DeviceType, readonly TextField[]> = {
  laptop: [...identity, "operating_system"],
  desktop: TEXT_FIELDS,
  gpu: identity,
  smartphone: identity,
};

/** Typy, przy których pytamy o blokadę dostępu i przekazanie danych dostępowych. */
export const LOCKABLE: readonly DeviceType[] = ["laptop", "desktop", "smartphone"];

type Option = { code: string; label: string };
const list = (...pairs: [string, string][]): Option[] =>
  pairs.map(([code, label]) => ({ code, label }));

// Decyzja D14. Te same kody pilnuje ograniczenie w bazie.
export const DAMAGE: Record<DeviceType, Option[]> = {
  laptop: list(
    ["scratches", "rysy"],
    ["cracked_case", "pęknięta obudowa"],
    ["damaged_screen", "uszkodzony ekran"],
    ["damaged_hinges", "uszkodzone zawiasy"],
    ["missing_keys", "brak klawiszy"],
    ["liquid", "ślady zalania"],
  ),
  desktop: list(
    ["scratches", "rysy"],
    ["dented_case", "wgnieciona obudowa"],
    ["cracked_glass", "pęknięta szyba"],
    ["damaged_ports", "uszkodzone porty"],
    ["liquid", "ślady zalania"],
  ),
  gpu: list(
    ["damaged_fan", "uszkodzony wentylator"],
    ["bent_bracket", "wygięty śledź"],
    ["damaged_connector", "uszkodzone złącze"],
    ["overheating", "ślady przegrzania"],
    ["missing_seal", "brak plomby"],
  ),
  smartphone: list(
    ["cracked_screen", "pęknięty ekran"],
    ["cracked_back", "pęknięty tył"],
    ["scratches", "rysy"],
    ["bent_case", "wygięta obudowa"],
    ["liquid", "ślady zalania"],
  ),
};

export const ACCESSORIES: Record<DeviceType, Option[]> = {
  laptop: list(["charger", "zasilacz"], ["bag", "torba"], ["mouse", "mysz"]),
  desktop: list(["power_cable", "kabel zasilający"], ["keyboard", "klawiatura"], ["mouse", "mysz"]),
  gpu: list(["box", "pudełko"], ["power_adapter", "adapter zasilania"]),
  smartphone: list(["charger", "ładowarka"], ["cable", "kabel"], ["case", "etui"]),
};

/** „Laptop Lenovo T480”; bez nazwy zostaje sam typ. */
export const deviceTitle = (device: { device_type: string; device_name: string | null }) =>
  [DEVICE_TYPES.find((item) => item.value === device.device_type)?.label, device.device_name]
    .filter(Boolean)
    .join(" ");

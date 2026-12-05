import {
  ACCESSORIES,
  DAMAGE,
  DATA_POLICIES,
  DEVICE_TYPES,
  FIELD_LABELS,
  LOCKABLE,
  TEXT_FIELDS,
  type DeviceType,
  type TextField,
} from "./options";

export type DeviceRow = Record<TextField, string | null> & {
  type: DeviceType;
  data_policy: string;
  visual_condition: string | null;
  notes: string | null;
  damage: string[];
  damage_other: string | null;
  accessories: string[];
  accessories_other: string | null;
  powers_on: boolean | null;
  has_access_lock: boolean | null;
  access_data_provided: boolean | null;
};

const answer = (value: boolean | null) =>
  value === null ? "nie sprawdzono" : value ? "tak" : "nie";

/** Para etykieta i wartość do podsumowania i ekranu zlecenia; puste pola pomijane. */
export function describeDevice(device: DeviceRow): [string, string][] {
  const label = <T extends { value: string; label: string }>(list: readonly T[], value: string) =>
    list.find((item) => item.value === value)?.label ?? value;
  const picked = (
    options: { code: string; label: string }[],
    codes: string[],
    other: string | null,
  ) =>
    [
      ...options.filter((option) => codes.includes(option.code)).map((option) => option.label),
      other,
    ]
      .filter(Boolean)
      .join(", ") || "brak";

  const rows: [string, string | null][] = [
    ["Typ", label(DEVICE_TYPES, device.type)],
    ...TEXT_FIELDS.map((name): [string, string | null] => [
      device.type === "smartphone" && name === "serial_number"
        ? "Numer seryjny lub IMEI"
        : FIELD_LABELS[name],
      device[name],
    ]),
    ["Co z danymi", label(DATA_POLICIES, device.data_policy)],
    ["Uruchamia się", answer(device.powers_on)],
    ...(LOCKABLE.includes(device.type)
      ? ([
          ["Blokada dostępu", answer(device.has_access_lock)],
          ["Dane dostępowe przekazane", answer(device.access_data_provided)],
        ] as [string, string][])
      : []),
    ["Uszkodzenia", picked(DAMAGE[device.type], device.damage, device.damage_other)],
    ["Akcesoria", picked(ACCESSORIES[device.type], device.accessories, device.accessories_other)],
    ["Stan wizualny", device.visual_condition],
    ["Uwagi", device.notes],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

import type { DeviceRow } from "./describe";
import { deviceLabel } from "./options";

/** „Laptop Lenovo T480”; bez producenta i modelu sam typ. */
export const deviceTitle = (device: DeviceRow) =>
  deviceLabel(device.type, [device.producer, device.model].filter(Boolean).join(" "));

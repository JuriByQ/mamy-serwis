import { describe, expect, it } from "vitest";
import { statusTone } from "@/modules/orders/views";

describe("kolor statusu", () => {
  it.each([
    ["received", "grey"],
    ["completed", "grey"],
    ["cancelled", "grey"],
    ["uneconomical", "grey"],
    ["diagnostics", "blue"],
    ["in_progress", "blue"],
    ["quality_check", "blue"],
    ["waiting_diagnostics", "amber"],
    ["waiting_customer", "amber"],
    ["waiting_parts", "amber"],
    ["ready_for_pickup", "green"],
  ] as const)("%s → %s", (status, tone) => expect(statusTone(status)).toBe(tone));
});

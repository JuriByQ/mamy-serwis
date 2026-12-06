import { describe, expect, it } from "vitest";
import {
  liveMessages,
  messageState,
  publishedMessages,
  STATUS_TEXTS,
  type CustomerMessage,
} from "@/modules/messages/messages";
import { STATUS_LABELS } from "@/modules/orders/status";

const message = (id: string, extra: Partial<CustomerMessage> = {}): CustomerMessage => ({
  id,
  body: `treść ${id}`,
  corrects_id: null,
  created_at: `2026-12-06T10:0${id.length}:00Z`,
  published_at: null,
  withdrawn_at: null,
  ...extra,
});

describe("komunikaty dla klienta", () => {
  it("stan wynika z publikacji i wycofania", () => {
    expect(messageState(message("a"))).toBe("draft");
    expect(messageState(message("a", { published_at: "x" }))).toBe("published");
    expect(messageState(message("a", { published_at: "x", withdrawn_at: "y" }))).toBe("withdrawn");
  });

  it("lista pomija wycofane i szkice zastąpione poprawką, a opublikowany zostaje obok poprawki", () => {
    const rows = [
      message("a", { published_at: "p" }),
      message("b", { corrects_id: "a" }),
      message("c"),
      message("cc", { corrects_id: "c" }),
      message("w", { withdrawn_at: "w" }),
    ];
    expect(liveMessages(rows).map((row) => row.id)).toEqual(["a", "b", "cc"].sort());
  });

  it("odrzucona poprawka nie zastępuje szkicu", () => {
    const rows = [message("c"), message("cc", { corrects_id: "c", withdrawn_at: "w" })];
    expect(liveMessages(rows).map((row) => row.id)).toEqual(["c"]);
  });

  it("na wydruk można wybrać tylko opublikowane niewycofane", () => {
    const rows = [
      message("a", { published_at: "p" }),
      message("b"),
      message("w", { published_at: "p", withdrawn_at: "w" }),
    ];
    expect(publishedMessages(rows).map((row) => row.id)).toEqual(["a"]);
  });

  it("każdy status ma domyślny komunikat", () => {
    expect(Object.keys(STATUS_TEXTS).sort()).toEqual(Object.keys(STATUS_LABELS).sort());
  });
});

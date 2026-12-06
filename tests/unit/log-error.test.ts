import { describe, expect, it, vi } from "vitest";
import { logError } from "@/lib/log-error";

const output = (error: unknown) => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  logError("customers.create", error);
  const line = spy.mock.calls.map((call) => call.join(" ")).join("\n");
  spy.mockRestore();
  return line;
};

describe("zapis błędów", () => {
  it("zawiera tylko nazwę operacji i kod", () => {
    const line = output({
      code: "23505",
      message: 'duplicate key "600100200"',
      details: "Key (email)=(jan@example.test) already exists.",
      hint: "sekret",
    });
    expect(line).toBe("[servicedesk] customers.create code=23505");
  });

  it("nie przepisuje kodu, który nie wygląda jak kod", () => {
    expect(output({ code: "jan@example.test 600100200" })).toBe(
      "[servicedesk] customers.create code=unknown",
    );
    expect(output(new Error("hasło=abc"))).toBe("[servicedesk] customers.create code=unknown");
    expect(output(null)).toBe("[servicedesk] customers.create code=unknown");
  });

  it("dla błędu bez kodu podaje status HTTP", () => {
    expect(output({ status: 503, message: "x" })).toBe("[servicedesk] customers.create code=503");
  });
});

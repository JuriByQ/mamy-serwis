import { describe, expect, it } from "vitest";
import { nameFilter, parseSearch } from "@/modules/customers/search";
import { signedIn, users } from "./helpers";

describe("D20: szukanie klienta po nazwisku, imieniu lub e-mailu", () => {
  const stamp = String(Date.now());

  it.each([
    ["first_name", `Zofia,(${stamp}) "Z"`],
    ["last_name", `O\\Brien ${stamp}`],
    ["email", `szuk_${stamp}%@example.test`],
  ])("%s ze znakami specjalnymi", async (column, value) => {
    const supabase = await signedIn(users.admin);
    const { error: insertError } = await supabase
      .from("customers")
      .insert({ [column]: value } as never);
    expect(insertError).toBeNull();
    const search = parseSearch(value);
    if (search.kind !== "name") throw new Error("oczekiwano szukania po nazwie");
    const { data, error } = await supabase
      .from("customers")
      .select("id")
      .or(nameFilter(search.pattern));
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });
});

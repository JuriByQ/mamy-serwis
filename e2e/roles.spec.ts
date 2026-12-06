import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { changeStatus, signIn, users } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

const PROFILE = "Pracownik testowy (role)";

/** Profil pracownika powiązany z kontem `employee`; idempotentnie, jak zrobiłby to admin. */
async function linkEmployeeProfile() {
  const env = parseEnv(readFileSync(".env.local", "utf8"));
  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const signedIn = await supabase.auth.signInWithPassword(users().admin);
  if (signedIn.error) throw signedIn.error;
  const existing = await supabase.from("employees").select("id").eq("name", PROFILE).maybeSingle();
  if (existing.error) throw existing.error;
  let id = existing.data?.id;
  if (!id) {
    const created = await supabase
      .from("employees")
      .insert({ name: PROFILE })
      .select("id")
      .single();
    if (created.error) throw created.error;
    id = created.data.id;
  }
  const linked = await supabase.rpc("link_employee_account", {
    p_employee_id: id,
    p_email: users().employee.email,
  });
  if (linked.error) throw linked.error;
}

test("D33, D34: pracownik pracuje na zleceniu jako własny profil, bez Ustawień", async ({
  browser,
}) => {
  await linkEmployeeProfile();
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, users().employee);
  await expect(page.getByRole("heading", { level: 1, name: "Dziś" })).toBeVisible();

  const menu = page.getByRole("navigation", { name: "Menu główne" });
  await expect(menu.getByRole("link", { name: "Zlecenia" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Ustawienia" })).toHaveCount(0);
  await page.goto("/ustawienia");
  await expect(page.getByRole("heading", { level: 1, name: "Dziś" })).toBeVisible();

  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Role${id}`, phone: `7${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const url = page.url().split("?")[0]!;
  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await changeStatus(page, "Rozpocznij diagnostykę", "W diagnostyce");

  await page.goto(`${url}?formularz=diagnoza`);
  const report = page.getByRole("region", { name: "Nowy raport" });
  await expect(report.getByLabel("Technik").locator("option")).toHaveText(["Wybierz…", PROFILE]);
  await report.getByLabel("Technik").selectOption({ label: PROFILE });
  await report.getByLabel("Wynik").selectOption({ label: "Możliwa naprawa" });
  await report.getByLabel("Ustalenia").fill("sucha pasta");
  await report.getByRole("button", { name: "Zapisz raport" }).click();
  await expect(report).toContainText("Raport zapisany.");

  // Karta klienta: pełnego audytu pracownik nie czyta.
  await page.goto("/klienci");
  await page
    .getByRole("link", { name: new RegExp(`Role${id}`) })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`Role${id}`);
  await expect(page.getByRole("heading", { name: "Historia zmian" })).toHaveCount(0);

  // Konto pracownika bez profilu widzi zlecenie, ale nie zapisze jako nikt.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, users().employeeNoProfile);
  await expect(otherPage.getByRole("heading", { level: 1, name: "Dziś" })).toBeVisible();
  await otherPage.goto(url);
  await expect(otherPage.getByRole("status")).toContainText(
    "nie ma powiązanego profilu pracownika",
  );
  await context.close();
  await other.close();
});

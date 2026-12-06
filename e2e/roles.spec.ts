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
  await menu.getByRole("link", { name: "Ustawienia" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ustawienia" })).toBeVisible();
  // Pracownik zarządza szablonami, ale nie widzi pracowników, kont ani usług.
  await expect(page.getByRole("heading", { name: "Szablony" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pracownicy" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Usługi" })).toHaveCount(0);
  // Limity SLA pracownik widzi, ale nie zmienia.
  await expect(page.getByRole("heading", { name: "Limity SLA" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Zapisz limit" })).toHaveCount(0);
  // E8: statystyki widzi także pracownik.
  await page.goto("/zlecenia/statystyki");
  await expect(page.getByRole("heading", { level: 1, name: "Statystyki" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Okres statystyk" })).toBeVisible();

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

test("rejestracja: konto bez roli czeka, admin wybiera je z listy i konto dostaje dostęp", async ({
  browser,
}) => {
  const id = unique();
  const account = {
    email: `rejestracja-${id}@servicedesk.test`,
    password: "Dlugie-haslo-testowe-123",
  };
  const profile = `Rejestracja ${id}`;

  // 1. Samodzielna rejestracja, bez logowania.
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto("/rejestracja");
  await guestPage.getByLabel("E-mail").fill(account.email);
  await guestPage.getByLabel("Hasło (co najmniej 12 znaków)").fill(account.password);
  await guestPage.getByLabel("Powtórz hasło").fill(account.password);
  await guestPage.getByRole("button", { name: "Załóż konto" }).click();
  await expect(guestPage.getByRole("status")).toContainText("Konto założone");

  // 2. Konto bez roli nie wchodzi do aplikacji.
  await signIn(guestPage, account);
  await expect(guestPage.getByRole("main").getByRole("alert")).toContainText(
    "To konto nie ma przypisanej roli.",
  );

  // 3. Admin dodaje profil i wybiera konto z listy.
  const admin = await browser.newContext();
  const adminPage = await admin.newPage();
  await signIn(adminPage, users().admin);
  await expect(adminPage.getByRole("heading", { level: 1, name: "Dziś" })).toBeVisible();
  await adminPage.goto("/ustawienia");
  await adminPage.getByLabel("Nowy pracownik").fill(profile);
  await adminPage.getByRole("button", { name: "Dodaj pracownika" }).click();
  const row = adminPage
    .getByRole("listitem")
    .filter({ has: adminPage.getByLabel(`Nazwa: ${profile}`) });
  await expect(row).toBeVisible();
  await row
    .getByLabel("Konto do powiązania")
    .selectOption({ label: `${account.email} (czeka na zatwierdzenie)` });
  await row.getByRole("button", { name: "Zatwierdź i powiąż" }).click();
  await expect(row).toContainText(`Konto: ${account.email} (pracownik)`);

  // 4. Po zatwierdzeniu konto loguje się jako pracownik.
  await signIn(guestPage, account);
  await expect(guestPage.getByRole("heading", { level: 1, name: "Dziś" })).toBeVisible();

  // 5. Odłączenie zwalnia konto do ponownego wyboru.
  await row.getByRole("button", { name: "Odłącz konto" }).click();
  await expect(row.getByLabel("Konto do powiązania")).toBeVisible();
  await guest.close();
  await admin.close();
});

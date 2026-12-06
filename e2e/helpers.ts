import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

type User = { email: string; password: string };

export const users = (): {
  admin: User;
  employee: User;
  employeeNoProfile: User;
  noRole: User;
  fakeAdmin: User;
} => JSON.parse(readFileSync("tests/fixtures/local-users.local.json", "utf8"));

export const ADMIN_STATE = "test-results/.auth/admin.json";

export async function signIn(page: Page, user: User) {
  await page.goto("/logowanie");
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Hasło").fill(user.password);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
}

/** Otwiera okno zmiany statusu: przyciskiem albo pozycją z „Więcej działań”. */
export async function openStatus(page: Page, action: string) {
  const main = page.getByRole("main");
  const button = main.getByRole("button", { name: action, exact: true });
  const dialog = page.getByRole("dialog");
  // Przycisk działa dopiero po uruchomieniu skryptów strony, stąd ponawianie.
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      if (await button.isVisible()) {
        await button.click();
      } else {
        const item = page.getByRole("menuitem", { name: action, exact: true });
        if (!(await item.isVisible())) {
          await main.getByRole("button", { name: "Więcej działań" }).click({ timeout: 1000 });
        }
        await item.click({ timeout: 1000 });
      }
    }
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  return dialog;
}

export async function confirmStatus(page: Page, action: string, note = "") {
  const dialog = await openStatus(page, action);
  await dialog.getByLabel(/^Notatka/).fill(note);
  await dialog.getByRole("button", { name: "Potwierdź" }).click();
  return dialog;
}

export async function changeStatus(page: Page, action: string, expected: string, note = "") {
  await confirmStatus(page, action, note);
  await expect(page.getByTestId("order-status")).toHaveText(expected);
}

/** „+ Dodaj wpis” → „Praca” albo „Diagnoza”. */
export async function openEntry(page: Page, kind: "Praca" | "Diagnoza") {
  const form = page.getByRole("region", { name: kind === "Praca" ? "Nowy wpis" : "Nowy raport" });
  await expect(async () => {
    const item = page.getByRole("menuitem", { name: kind, exact: true });
    if (!(await item.isVisible())) {
      await page.getByRole("button", { name: "+ Dodaj wpis" }).click({ timeout: 1000 });
    }
    await item.click({ timeout: 1000 });
    await expect(form).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 15_000 });
}

export const feedItems = (page: Page, text?: RegExp) => {
  const items = page.getByRole("region", { name: "Przebieg" }).getByRole("listitem");
  return text ? items.filter({ hasText: text }) : items;
};

/** Główny przycisk, który otwiera formularz (kontrola, wydanie, zwrot). */
export async function openForm(page: Page, action: string, region: string) {
  await expect(async () => {
    await page.getByRole("main").getByRole("link", { name: action, exact: true }).click({
      timeout: 1000,
    });
    await expect(page.getByRole("region", { name: region })).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 15_000 });
}

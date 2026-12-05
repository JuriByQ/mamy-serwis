import { expect, test, type Page } from "@playwright/test";
import { NAV_ITEMS } from "../src/lib/navigation";
import { signIn, users } from "./helpers";

async function expectLoginScreen(page: Page) {
  await expect(page).toHaveURL(/\/logowanie$/);
  await expect(page.getByRole("heading", { level: 1, name: "Logowanie" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Menu główne" })).toHaveCount(0);
}

for (const path of [...NAV_ITEMS.map((item) => item.href), "/nie-ma-takiej-strony"]) {
  test(`T02: bez logowania ${path} prowadzi do logowania`, async ({ page }) => {
    await page.goto(path);
    await expectLoginScreen(page);
  });
}

test("złe hasło nie wpuszcza", async ({ page }) => {
  await signIn(page, { ...users().admin, password: "zle-haslo-123456" });
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Nieprawidłowy e-mail lub hasło.",
  );
  await page.goto("/");
  await expectLoginScreen(page);
});

for (const name of ["noRole", "fakeAdmin"] as const) {
  test(`konto ${name} z dobrym hasłem nie dostaje dostępu`, async ({ page }) => {
    await signIn(page, users()[name]);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "To konto nie ma uprawnień administratora.",
    );
    await page.goto("/klienci");
    await expectLoginScreen(page);
  });
}

test("wylogowanie zamyka dostęp, także po powrocie na chronioną stronę", async ({ page }) => {
  await signIn(page, users().admin);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await page.getByRole("button", { name: "Wyloguj się" }).click();
  await expectLoginScreen(page);
  await page.goto("/klienci");
  await expectLoginScreen(page);
});

test("zepsute ciasteczko sesji kończy się logowaniem, nie błędem", async ({ page, context }) => {
  await context.addCookies([
    { name: "sb-127-auth-token", value: "base64-smieci", domain: "localhost", path: "/" },
  ]);
  const response = await page.goto("/klienci");
  expect(response?.status()).toBe(200);
  await expectLoginScreen(page);
});

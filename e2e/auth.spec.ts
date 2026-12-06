import { expect, test, type Page } from "@playwright/test";
import { NAV_ITEMS, NEW_ORDER } from "../src/lib/navigation";
import { signIn, users } from "./helpers";

async function expectLoginScreen(page: Page) {
  await expect(page).toHaveURL(/\/logowanie$/);
  await expect(page.getByRole("heading", { level: 1, name: "Logowanie" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Menu główne" })).toHaveCount(0);
}

const PROTECTED = [
  ...NAV_ITEMS.map((item) => item.href),
  NEW_ORDER.href,
  "/zlecenia/nieprzypisane",
  "/kolejki",
  "/diagnostyka",
  "/dziennik",
  "/dokumenty",
  "/nie-ma-takiej-strony",
];

for (const path of PROTECTED) {
  test(`T02: bez logowania ${path} prowadzi do logowania`, async ({ page }) => {
    await page.goto(path);
    await expectLoginScreen(page);
  });
}

test("T02: ekran rejestracji jest otwarty bez logowania", async ({ page }) => {
  await page.goto("/rejestracja");
  await expect(page).toHaveURL(/\/rejestracja$/);
  await expect(page.getByRole("button", { name: "Załóż konto" })).toBeVisible();
});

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
      "To konto nie ma przypisanej roli.",
    );
    await page.goto("/klienci");
    await expectLoginScreen(page);
  });
}

test("wylogowanie zamyka dostęp, także po powrocie na chronioną stronę", async ({ page }) => {
  await signIn(page, users().admin);
  await expect(page.getByRole("heading", { level: 1, name: "Dziś" })).toBeVisible();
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

test("logowanie pokazuje płytkę z nazwą i mieści się na telefonie", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/logowanie");
  await expect(page).toHaveTitle("Logowanie | mamyserwis");
  const board = page.getByRole("img", { name: "mamyserwis" });
  await expect(board).toBeVisible();
  await expect
    .poll(() => board.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const [path, type] of [
  ["/icon.svg", "image/svg+xml"],
  ["/apple-icon.png", "image/png"],
]) {
  test(`ikona ${path} jest dostępna bez logowania`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain(type);
  });
}

test("wyjątek dla ikon nie otwiera innych adresów", async ({ page }) => {
  await page.goto("/icon.svgx");
  await expectLoginScreen(page);
});

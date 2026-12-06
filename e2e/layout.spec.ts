import { expect, test } from "@playwright/test";
import { NAV_ITEMS, NEW_ORDER } from "../src/lib/navigation";

test("strona jest po polsku i ma pełną nawigację", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  await expect(page).toHaveTitle("Dziś | mamyserwis");
  const nav = page.getByRole("navigation", { name: "Menu główne" });
  await expect(nav.getByRole("link")).toHaveText(NAV_ITEMS.map((item) => item.label));
});

for (const item of NAV_ITEMS) {
  test(`trasa ${item.href} działa i podświetla „${item.label}”`, async ({ page }) => {
    const response = await page.goto(item.href);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: item.label })).toBeVisible();
    const menu = page.getByRole("navigation", { name: "Menu główne" });
    await expect(menu.locator('a[aria-current="page"]')).toHaveText(item.label);
  });
}

test("nieznany adres pokazuje polską stronę 404", async ({ page }) => {
  const response = await page.goto("/nie-ma-takiej-strony");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Nie znaleziono strony" }),
  ).toBeVisible();
});

test("przycisk „+ Nowe zlecenie” otwiera przyjęcie", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: NEW_ORDER.label }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nowe zlecenie" })).toBeVisible();
  const response = await page.goto(NEW_ORDER.href);
  expect(response?.status()).toBe(200);
});

for (const [from, to] of [
  ["/kolejki?q=abc", /\/zlecenia\?(?=.*tryb=technicy)(?=.*q=abc)/],
  ["/zlecenia/nieprzypisane?q=abc", /\/zlecenia\?(?=.*widok=nieprzypisane)(?=.*q=abc)/],
  ["/diagnostyka", /widok=diagnostyka/],
  ["/dziennik", /typ=prace/],
  ["/dokumenty", /typ=dokumenty/],
] as const) {
  test(`stary adres ${from} prowadzi dalej`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  });
}

test("na telefonie 375 px menu jest na dole i nie zasłania treści", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const newOrder = page.getByRole("link", { name: NEW_ORDER.label });
  for (const path of ["/zlecenia?widok=wszystkie", "/"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
  const menu = page.getByRole("navigation", { name: "Menu główne" });
  for (const name of ["Dziś", "Zlecenia", "Klienci"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(newOrder).toBeVisible();

  await page.goto("/zlecenia?widok=wszystkie");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = await page.getByRole("main").getByRole("listitem").last().boundingBox();
  const bar = await newOrder.boundingBox();
  expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y);

  const settings = page.getByRole("link", { name: "Ustawienia" });
  const logout = page.getByRole("button", { name: "Wyloguj się" });
  const more = page.getByRole("button", { name: "Więcej", exact: true }).last();
  await expect(settings).toBeHidden();
  await expect(logout).toBeHidden();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(logout).toBeVisible();
  await settings.click();
  await expect(page.getByRole("heading", { level: 1, name: "Ustawienia" })).toBeVisible();
  await expect(settings).toBeHidden();
});

test("menu nie trafia na wydruk", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation", { name: "Menu główne" })).toBeHidden();
  await expect(page.getByRole("link", { name: NEW_ORDER.label })).toBeHidden();
});

for (const width of [1280, 375]) {
  test(`logo widać raz przy ${width} px, a na wydruku wcale`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/");
    const logo = page.getByRole("img", { name: "mamyserwis" }).filter({ visible: true });
    await expect(logo).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.emulateMedia({ media: "print" });
    await expect(logo).toHaveCount(0);
  });
}

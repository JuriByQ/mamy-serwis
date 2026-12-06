import { expect, test } from "@playwright/test";
import { NAV_ITEMS } from "../src/lib/navigation";

test("strona jest po polsku i ma pełną nawigację", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  await expect(page).toHaveTitle("Dashboard | ServiceDesk");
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

test("na telefonie 390 px menu działa i nie ma poziomego przewijania", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const settings = page.getByRole("link", { name: "Ustawienia" });
  await expect(settings).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).click();
  await settings.click();
  await expect(page.getByRole("heading", { level: 1, name: "Ustawienia" })).toBeVisible();
  await expect(settings).toBeHidden();
});

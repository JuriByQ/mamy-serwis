import { expect, test } from "@playwright/test";

test("pracownicy: lista startowa, dodanie, duplikat, dezaktywacja", async ({ page }) => {
  const name = `Test ${Date.now()}`;
  await page.goto("/ustawienia");
  const list = page.getByRole("list", { name: "Pracownicy" });
  for (const employee of ["Wiktor", "Łukasz", "Kuba", "Mateusz"]) {
    await expect(list.getByRole("textbox", { name: `Nazwa: ${employee}` })).toHaveValue(employee);
  }

  await page.getByLabel("Nowy pracownik").fill(name);
  await page.getByRole("button", { name: "Dodaj pracownika" }).click();
  await expect(list.getByRole("textbox", { name: `Nazwa: ${name}` })).toBeVisible();

  await page.getByLabel("Nowy pracownik").fill(name.toUpperCase());
  await page.getByRole("button", { name: "Dodaj pracownika" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("już istnieje");

  const row = list
    .getByRole("listitem")
    .filter({ has: page.getByRole("textbox", { name: `Nazwa: ${name}` }) });
  await row.getByRole("button", { name: "Dezaktywuj" }).click();
  await expect(row).toContainText("nieaktywny");
  await page.reload();
  await expect(row.getByRole("button", { name: "Aktywuj" })).toBeVisible();
});

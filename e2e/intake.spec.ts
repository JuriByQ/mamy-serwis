import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/zlecenia/nowe");
});

test("pola i checklista zależą od typu urządzenia", async ({ page }) => {
  await page.getByLabel("Typ urządzenia").selectOption("laptop");
  await expect(page.getByLabel("System operacyjny")).toBeVisible();
  await expect(page.getByLabel("uszkodzone zawiasy")).toBeVisible();
  await expect(page.getByLabel("Składanie komputera", { exact: true })).toHaveCount(0);

  await page.getByLabel("Typ urządzenia").selectOption("gpu");
  await expect(page.getByLabel("System operacyjny")).toHaveCount(0);
  await expect(page.getByLabel("wygięty śledź")).toBeVisible();

  await page.getByLabel("Typ urządzenia").selectOption("smartphone");
  await expect(page.getByLabel("Numer seryjny lub IMEI")).toBeVisible();
});

test("składanie komputera: lista części z sumą i sprawdzenie danych", async ({ page }) => {
  await page.getByLabel("Typ urządzenia").selectOption("desktop");
  await page.getByLabel("Co z danymi").selectOption("not_applicable");
  await page.getByLabel("Składanie komputera", { exact: true }).check();
  await page.getByLabel("Opis: Składanie komputera").fill("komputer do gier");

  await page.getByRole("button", { name: "Dodaj część" }).click();
  const first = page.getByRole("group", { name: "Część 1" });
  await first.getByLabel("Nazwa i model").fill("DDR5 16 GB");
  await first.getByLabel("Ilość").fill("2");
  await first.getByLabel("Cena za sztukę (zł)").fill("249,99");
  await page.getByRole("button", { name: "Dodaj część" }).click();
  const second = page.getByRole("group", { name: "Część 2" });
  await second.getByLabel("Nazwa i model").fill("Obudowa");
  await second.getByLabel("Cena za sztukę (zł)").fill("1 000");
  await second.getByLabel("Dostarcza").selectOption("client");
  await expect(page.getByTestId("parts-total")).toHaveText(/1\s?499,98\s?zł/);

  await page.getByRole("button", { name: "Sprawdź dane" }).click();
  await expect(page.getByRole("status")).toContainText("Dane są poprawne");
  await expect(first.getByLabel("Nazwa i model")).toHaveValue("DDR5 16 GB");

  await page.getByRole("button", { name: "Usuń część 1" }).click();
  await expect(page.getByTestId("parts-total")).toHaveText(/1\s?000,00\s?zł/);
  await expect(
    page.getByRole("group", { name: "Część 1" }).getByLabel("Nazwa i model"),
  ).toHaveValue("Obudowa");
});

test("błędy są pokazane, a formularz zostaje wypełniony", async ({ page }) => {
  await page.getByLabel("Typ urządzenia").selectOption("laptop");
  await page.getByLabel("Producent").fill("Lenovo");
  await page.getByRole("button", { name: "Sprawdź dane" }).click();
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("Wybierz, co z danymi.");
  await expect(alert).toContainText("Wybierz co najmniej jedną usługę.");
  await expect(page.getByLabel("Producent")).toHaveValue("Lenovo");
});

test("dezaktywowana usługa znika z formularza", async ({ page }) => {
  await page.goto("/ustawienia");
  const row = page
    .getByRole("list", { name: "Usługi" })
    .getByRole("listitem")
    .filter({ hasText: "Odzyskiwanie danych" });
  await row.getByRole("button", { name: "Dezaktywuj" }).click();
  await expect(row).toContainText("nieaktywna");
  try {
    await page.goto("/zlecenia/nowe");
    await page.getByLabel("Typ urządzenia").selectOption("laptop");
    await expect(page.getByLabel("Naprawa", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Odzyskiwanie danych", { exact: true })).toHaveCount(0);
  } finally {
    await page.goto("/ustawienia");
    await row.getByRole("button", { name: "Aktywuj" }).click();
    await expect(row.getByRole("button", { name: "Dezaktywuj" })).toBeVisible();
  }
});

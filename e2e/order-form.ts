import { expect, type Page } from "@playwright/test";

export const unique = () =>
  String(Date.now() % 1e7).padStart(7, "0") + Math.floor(Math.random() * 10);

export async function fillOrder(
  page: Page,
  { type, lastName, phone }: { type: string; lastName: string; phone: string },
) {
  await page.getByLabel("Nowy klient").check();
  await page.getByLabel("Nazwisko").fill(lastName);
  await page.getByLabel("Telefon", { exact: true }).fill(phone);
  await page.getByLabel("Typ urządzenia").selectOption(type);
  await page.getByLabel("Co z danymi").selectOption("preserve");
  await page.getByLabel("Opis usterki").fill("nie włącza się");
  await page.getByLabel("Osoba przyjmująca").selectOption({ label: "Wiktor" });
}

export async function saveOrder(page: Page) {
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(page.getByRole("heading", { name: "Podsumowanie przed zapisem" })).toBeVisible();
  await page.getByRole("button", { name: "Zapisz zlecenie" }).click();
  await expect(page.getByRole("status")).toHaveText("Zlecenie zapisane.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /^serwis234628\/\d{4}\/\d{2}\/\d{5,}$/,
  );
}

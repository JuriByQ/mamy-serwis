import { expect, type Page } from "@playwright/test";

export const unique = () =>
  String(Date.now() % 1e7).padStart(7, "0") + Math.floor(Math.random() * 10);

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 2, name, exact: true });

/** Przechodzi do kroku przyjęcia przez pasek kroków. */
export async function goToStep(page: Page, name: string) {
  const steps = page.getByRole("navigation", { name: "Kroki przyjęcia" });
  // Pasek działa dopiero po uruchomieniu skryptów strony, stąd ponawianie.
  await expect(async () => {
    await steps.getByRole("button", { name, exact: true }).click();
    await expect(heading(page, name)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
}

export async function nextStep(page: Page, name: string) {
  await page.getByRole("button", { name: "Dalej", exact: true }).click();
  await expect(heading(page, name)).toBeVisible();
}

const TYPE_LABELS: Record<string, string> = {
  laptop: "Laptop",
  desktop: "Komputer stacjonarny",
  gpu: "Karta graficzna",
  smartphone: "Smartfon",
};

/** Typ urządzenia to grupa przełączników; przycisk działa po uruchomieniu skryptów strony. */
export async function chooseType(page: Page, type: string) {
  await page.getByRole("radio", { name: TYPE_LABELS[type]!, exact: true }).check();
}

/** „+ Nowy klient”: przycisk działa dopiero po uruchomieniu skryptów strony. */
export async function newClient(page: Page) {
  await expect(async () => {
    await page.getByRole("button", { name: "+ Nowy klient" }).click({ timeout: 1000 });
    await expect(page.getByLabel("Nazwisko")).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
}

/** Wpisuje frazę w wyszukiwarkę klienta; wyniki pojawiają się bez klikania. */
export async function findClient(page: Page, query: string) {
  await page.getByLabel("Telefon, nazwisko lub e-mail").fill(query);
}

/** Wypełnia obowiązkowe pola i zostawia formularz na kroku „Usterka i usługi”. */
export async function fillOrder(
  page: Page,
  { type, lastName, phone }: { type: string; lastName: string; phone: string },
) {
  await newClient(page);
  await page.getByLabel("Nazwisko").fill(lastName);
  await page.getByLabel("Telefon", { exact: true }).fill(phone);
  await nextStep(page, "Urządzenie");
  await chooseType(page, type);
  await page.getByLabel("Co z danymi").selectOption("preserve");
  await nextStep(page, "Usterka i usługi");
  await page.getByLabel("Opis usterki").fill("nie włącza się");
  await page.getByLabel("Osoba przyjmująca").selectOption({ label: "Wiktor" });
}

export async function saveOrder(page: Page) {
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(page.getByRole("heading", { name: "Podsumowanie przed zapisem" })).toBeVisible();
  await page.getByRole("button", { name: "Zapisz zlecenie" }).click();
  await expect(page.getByRole("status")).toHaveText("Zlecenie zapisane.");
  await expect(page.getByTestId("order-number")).toHaveText(/^serwis234628\/\d{4}\/\d{2}\/\d{5,}$/);
}

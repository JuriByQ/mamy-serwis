import { expect, test, type Page } from "@playwright/test";

// Dane zostają w lokalnej bazie, więc każdy przebieg używa własnych.
const unique = () => String(Date.now() % 1e7).padStart(7, "0") + Math.floor(Math.random() * 10);

async function addCustomer(page: Page, lastName: string, phone: string) {
  await page.goto("/klienci/nowy");
  await page.getByLabel("Imię").fill("Jan");
  await page.getByLabel("Nazwisko").fill(lastName);
  await page.getByLabel("Telefon").fill(phone);
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
}

test("T04: dodanie klienta i edycja", async ({ page }) => {
  const id = unique();
  await addCustomer(page, `Dodany${id}`, `5${id}`);
  await expect(page.getByRole("heading", { level: 1, name: `Jan Dodany${id}` })).toBeVisible();
  await page.getByLabel("Uwagi").fill("woli SMS");
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await expect(page.getByRole("status")).toHaveText("Zapisano.");
  await page.reload();
  await expect(page.getByLabel("Uwagi")).toHaveValue("woli SMS");
});

test("błąd walidacji nie czyści formularza", async ({ page }) => {
  await addCustomer(page, "Kowalski", "brak numeru");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("telefon");
  await expect(page.getByLabel("Nazwisko")).toHaveValue("Kowalski");
  await expect(page.getByLabel("Telefon")).toHaveValue("brak numeru");
});

test("T05: wyszukiwanie po telefonie w innym zapisie i po nazwisku", async ({ page }) => {
  const id = unique();
  const phone = `6${id}`;
  await addCustomer(page, `Szukany${id}`, phone);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Jan Szukany${id}`);

  for (const query of [
    `+48 ${phone.slice(0, 3)} ${phone.slice(3, 6)} ${phone.slice(6)}`,
    `szukany${id}`,
  ]) {
    await page.goto("/klienci");
    await page
      .getByRole("searchbox", { name: "Szukaj po nazwisku, imieniu, e-mailu lub telefonie" })
      .fill(query);
    await page.getByRole("button", { name: "Szukaj" }).click();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("link", { name: `Jan Szukany${id}` })).toBeVisible();
  }
});

test("T06: istniejący klient jest podpowiadany, a wspólny numer wymaga potwierdzenia", async ({
  page,
}) => {
  const id = unique();
  const phone = `7${id}`;
  await addCustomer(page, `Pierwszy${id}`, phone);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Jan Pierwszy${id}`);

  await addCustomer(page, `Drugi${id}`, `+48${phone}`);
  const warning = page.getByRole("main").getByRole("alert");
  await expect(warning).toContainText("Ten numer jest już w bazie");
  await expect(page.getByLabel("Nazwisko")).toHaveValue(`Drugi${id}`);
  await warning.getByRole("link", { name: `Jan Pierwszy${id}` }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Jan Pierwszy${id}`);

  await page.goto(`/klienci?q=${phone}`);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);

  await addCustomer(page, `Drugi${id}`, phone);
  await page.getByRole("button", { name: "Dodaj jako inną osobę" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Jan Drugi${id}`);
  await page.goto(`/klienci?q=${phone}`);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(2);
});

test("zły identyfikator klienta daje 404", async ({ page }) => {
  expect((await page.goto("/klienci/abc"))?.status()).toBe(404);
});

test("D20: sam e-mail wystarczy, a pusty formularz nie", async ({ page }) => {
  const email = `sam${unique()}@example.test`;
  await page.goto("/klienci/nowy");
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("co najmniej jedno");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(email);
  await page.goto(`/klienci?q=${email}`);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
});

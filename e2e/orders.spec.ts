import { expect, test } from "@playwright/test";
import { signedIn, users } from "../tests/integration/helpers";
import { fillOrder, goToStep, nextStep, saveOrder, unique } from "./order-form";

test.beforeEach(async ({ page }) => {
  await page.goto("/zlecenia/nowe");
});

for (const [id, type, label] of [
  ["T07", "laptop", "Laptop"],
  ["T08", "desktop", "Komputer stacjonarny"],
  ["T09", "gpu", "Karta graficzna"],
  ["T10", "smartphone", "Smartfon"],
] as const) {
  test(`${id}, T13: zlecenie (${label}) bez technika`, async ({ page }) => {
    await fillOrder(page, { type, lastName: `Typ${unique()}`, phone: `5${unique()}` });
    await goToStep(page, "Urządzenie");
    await page.getByLabel("Producent").fill("Firma");
    await goToStep(page, "Usterka i usługi");
    await page.getByLabel("Naprawa", { exact: true }).check();
    await page.getByLabel("Opis: Naprawa").fill("diagnoza i naprawa");
    await saveOrder(page);
    const main = page.getByRole("main");
    await expect(main).toContainText("Przyjęte");
    await expect(main).toContainText("Nieprzypisany");
    await expect(main).toContainText("diagnoza i naprawa");
    await page.getByRole("group", { name: "Urządzenie i akcesoria" }).locator("summary").click();
    await expect(main).toContainText(label);
    await expect(main).toContainText("Firma");
  });
}

test("T11, T12: wiele usług, części, osobny technik, priorytet i termin", async ({ page }) => {
  await fillOrder(page, { type: "desktop", lastName: `Budowa${unique()}`, phone: `5${unique()}` });
  await page.getByLabel("Technik").selectOption({ label: "Kuba" });
  await page.getByLabel("Priorytet").selectOption("urgent");
  await page.getByLabel("Termin").fill("2020-01-15");
  await page.getByLabel("Składanie komputera", { exact: true }).check();
  await page.getByLabel("Opis: Składanie komputera").fill("komputer do gier");
  await page.getByLabel("Upgrade / modernizacja", { exact: true }).check();
  await page.getByLabel("Opis: Upgrade / modernizacja").fill("więcej RAM");
  await page.getByRole("button", { name: "Dodaj część" }).click();
  await page.getByLabel("Nazwa i model").fill("DDR5 16 GB");
  await page.getByLabel("Cena za sztukę (zł)").fill("249,99");
  await saveOrder(page);
  const main = page.getByRole("main");
  for (const text of [
    "Wiktor",
    "Kuba",
    "Pilny",
    "Przeterminowane",
    "komputer do gier",
    "więcej RAM",
    "DDR5 16 GB",
    "249,99",
  ]) {
    await expect(main).toContainText(text);
  }
});

test("istniejący klient: wyszukanie, powrót z podsumowania i dwuklik zapisu", async ({ page }) => {
  const lastName = `Staly${unique()}`;
  const phone = `8${unique()}`;
  await fillOrder(page, { type: "gpu", lastName, phone });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("pierwsze");
  await saveOrder(page);

  await page.goto("/zlecenia/nowe");
  await page.getByLabel("Istniejący klient").check();
  await page.getByLabel("Szukaj klienta").fill(phone);
  await page.getByRole("button", { name: "Szukaj klienta" }).click();
  await page.getByRole("radio", { name: new RegExp(lastName) }).check();
  await nextStep(page, "Urządzenie");
  await page.getByLabel("Typ urządzenia").selectOption("laptop");
  await page.getByLabel("Co z danymi").selectOption("preserve");
  await nextStep(page, "Usterka i usługi");
  await page.getByLabel("Opis usterki").fill("druga sprawa");
  await page.getByLabel("Osoba przyjmująca").selectOption({ label: "Łukasz" });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("drugie");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  const summary = page.getByRole("region", { name: "Podsumowanie przed zapisem" });
  await expect(summary).toContainText(lastName);
  await page.getByRole("button", { name: "Wróć do edycji" }).click();
  await expect(page.getByLabel("Opis usterki")).toHaveValue("druga sprawa");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await page.getByRole("button", { name: "Zapisz zlecenie" }).dblclick();
  await expect(page.getByRole("status")).toHaveText("Zlecenie zapisane.");

  const admin = await signedIn(users.admin);
  const { data } = await admin
    .from("customers")
    .select("id, service_orders(id)")
    .eq("phone_normalized", phone);
  expect(data).toHaveLength(1);
  expect(data![0]!.service_orders).toHaveLength(2);
});

test("nowy klient ze znanym numerem dostaje podpowiedź", async ({ page }) => {
  const phone = `4${unique()}`;
  await fillOrder(page, { type: "gpu", lastName: "Pierwsza", phone });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("a");
  await saveOrder(page);

  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "gpu", lastName: "Druga", phone });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("b");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Ten numer jest już w bazie",
  );
  await page.getByRole("button", { name: "To inna osoba" }).click();
  await expect(page.getByRole("heading", { name: "Podsumowanie przed zapisem" })).toBeVisible();

  await page.getByRole("button", { name: "Wróć do edycji" }).click();
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await page.getByRole("button", { name: /Wybierz: .*Pierwsza/ }).click();
  await goToStep(page, "Usterka i usługi");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(page.getByRole("region", { name: "Podsumowanie przed zapisem" })).toContainText(
    "Pierwsza",
  );
});

test("zły identyfikator zlecenia daje 404", async ({ page }) => {
  expect((await page.goto("/zlecenia/abc"))?.status()).toBe(404);
});

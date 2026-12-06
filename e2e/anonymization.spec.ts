import { expect, test } from "@playwright/test";
import { changeStatus } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

test("D17: admin anonimizuje klienta dopiero po zamknięciu zleceń, a karta zostaje zamrożona", async ({
  page,
}) => {
  const id = unique();
  const name = `Anonim${id}`;
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: name, phone: `7${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const orderUrl = page.url().split("?")[0]!;

  await page
    .getByRole("main")
    .getByRole("link", { name: new RegExp(name) })
    .first()
    .click();
  await page.waitForURL(/\/klienci\/[0-9a-f-]{36}/);
  const card = page.url();

  // Otwarte zlecenie blokuje anonimizację.
  await page.getByRole("button", { name: "Zanonimizuj dane klienta" }).click();
  const dialog = page.getByRole("dialog", { name: "Zanonimizuj dane klienta" });
  await dialog.getByRole("button", { name: "Zanonimizuj bezpowrotnie" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Podaj powód anonimizacji.");
  await dialog.getByLabel("Powód anonimizacji (wymagany)").fill("Prośba klienta");
  await dialog.getByRole("button", { name: "Zanonimizuj bezpowrotnie" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Klient ma otwarte zlecenia");
  await dialog.getByRole("button", { name: "Wróć" }).click();

  // Po anulowaniu zlecenia przechodzi.
  await page.goto(orderUrl);
  await changeStatus(page, "Anuluj zlecenie", "Anulowane", "rezygnacja");
  await page.goto(card);
  await page.getByRole("button", { name: "Zanonimizuj dane klienta" }).click();
  await dialog.getByLabel("Powód anonimizacji (wymagany)").fill("Prośba klienta");
  await dialog.getByRole("button", { name: "Zanonimizuj bezpowrotnie" }).click();

  await expect(page.getByRole("status").filter({ hasText: "zanonimizowane" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Klient zanonimizowany");
  await expect(page.getByRole("main")).not.toContainText(name);
  await expect(page.getByRole("button", { name: "Zanonimizuj dane klienta" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Zapisz" })).toHaveCount(0);

  // Dane nie wracają na ekran zlecenia ani do wyszukiwarki.
  await page.goto(orderUrl);
  await expect(page.getByRole("main")).not.toContainText(name);
  await page.goto(`/klienci?q=${name}`);
  await expect(page.getByRole("main")).not.toContainText(name);
});

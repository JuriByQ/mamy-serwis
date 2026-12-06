import { expect, test, type Page } from "@playwright/test";
import { changeStatus, confirmStatus, openStatus } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Ekran${id}`, phone: `9${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  return { id, url: page.url().split("?")[0]! };
}

const status = (page: Page) => page.getByTestId("order-status");
const step = (page: Page) =>
  page.getByRole("list", { name: "Etapy zlecenia" }).locator('[aria-current="step"]');

test("nagłówek mówi o sprzęcie i kliencie, a pasek pokazuje etap", async ({ page }) => {
  const order = await newOrder(page);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(`Laptop · Ekran${order.id}`);
  await expect(page.getByTestId("order-number")).toHaveText(/^serwis234628\/\d{4}\/\d{2}\/\d{5,}$/);
  await expect(step(page)).toHaveText("Przyjęte");

  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await expect(step(page)).toHaveText("Diagnoza");
});

test("anulowanie wymaga notatki, potem zostaje zwrot sprzętu", async ({ page }) => {
  await newOrder(page);
  const dialog = await confirmStatus(page, "Anuluj zlecenie");
  await expect(dialog.getByRole("alert")).toContainText("Dodaj notatkę");
  await expect(status(page)).toHaveText("Przyjęte");

  await dialog.getByLabel("Notatka (wymagana)").fill("rezygnacja");
  await dialog.getByRole("button", { name: "Potwierdź" }).click();
  await expect(status(page)).toHaveText("Anulowane");
  await expect(dialog).toBeHidden();
  await expect(step(page)).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: "Zwróć sprzęt" })).toBeVisible();
});

test("zmiana z drugiej karty: komunikat o konflikcie, notatka zostaje", async ({
  page,
  context,
}) => {
  const order = await newOrder(page);
  const second = await context.newPage();
  await second.goto(order.url);
  const dialog = await openStatus(second, "Anuluj zlecenie");
  await dialog.getByLabel("Notatka (wymagana)").fill("zostaje");

  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await dialog.getByRole("button", { name: "Potwierdź" }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Status zmienił się w międzyczasie. Odśwież stronę.",
  );
  await expect(dialog.getByLabel("Notatka (wymagana)")).toHaveValue("zostaje");
});

test("klawiatura: Escape zamyka okno i fokus wraca na przycisk", async ({ page }) => {
  await newOrder(page);
  const dialog = await openStatus(page, "Przekaż do diagnostyki");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Przekaż do diagnostyki" })).toBeFocused();

  const cancel = await openStatus(page, "Anuluj zlecenie");
  await page.keyboard.press("Escape");
  await expect(cancel).toBeHidden();
  await expect(page.getByRole("button", { name: "Więcej działań" })).toBeFocused();
});

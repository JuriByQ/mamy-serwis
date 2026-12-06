import { expect, test, type Page } from "@playwright/test";
import { changeStatus, feedItems, openEntry } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Diagnoza${id}`, phone: `4${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const number = await page.getByTestId("order-number").innerText();
  return { number, url: page.url().split("?")[0]! };
}

const form = (page: Page) => page.getByRole("region", { name: "Nowy raport" });
const reports = (page: Page) => feedItems(page, /Diagnostyka(, korekta)?:/);

async function addReport(page: Page, result: string, findings = "") {
  await form(page).getByLabel("Technik").selectOption({ label: "Mateusz" });
  await form(page).getByLabel("Wynik").selectOption({ label: result });
  if (findings) await form(page).getByLabel("Ustalenia").fill(findings);
  await form(page).getByRole("button", { name: "Zapisz raport" }).click();
  await expect(form(page)).toContainText("Raport zapisany.");
}

test("T19, T20: raporty, korekta i skrót do kontroli jakości", async ({ page }) => {
  const order = await newOrder(page);
  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await changeStatus(page, "Rozpocznij diagnostykę", "W diagnostyce");
  // Bez raportu „brak usterki” nie da się pominąć naprawy.
  await expect(async () => {
    await page.getByRole("button", { name: "Więcej działań" }).click({ timeout: 1000 });
    await expect(page.getByRole("menuitem", { name: "Rozpocznij naprawę" })).toBeVisible({
      timeout: 1000,
    });
  }).toPass();
  await expect(page.getByRole("menuitem", { name: "Przekaż do kontroli" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await openEntry(page, "Diagnoza");
  await form(page).getByRole("button", { name: "Zapisz raport" }).click();
  await expect(form(page).getByRole("alert")).toContainText("Wybierz technika.");

  await addReport(page, "Możliwa naprawa", "zimny lut");
  await expect(reports(page)).toHaveCount(1);
  // Kropka diagnozy w „Przebiegu” jest bursztynowa, jak w makiecie.
  await expect(reports(page).first().locator("[aria-hidden]").first()).toHaveCSS(
    "background-color",
    "rgb(150, 97, 10)",
  );

  await reports(page).first().getByRole("link", { name: "Popraw" }).click();
  await expect(form(page).getByLabel("To korekta ostatniego raportu")).toBeChecked();
  await expect(form(page).getByLabel("Ustalenia")).toHaveValue("zimny lut");
  await form(page).getByLabel("Ustalenia").fill("");
  await addReport(page, "Nie stwierdzono usterki");
  await expect(reports(page)).toHaveCount(2);
  await expect(reports(page).first()).toContainText("Korekta poprzedniego raportu");
  await expect(reports(page).last()).toContainText("zimny lut");
  await expect(reports(page).last()).toContainText("Poprawiony nowszym wpisem");

  await page.goto(`/zlecenia?widok=diagnostyka&q=${encodeURIComponent(order.number)}`);
  await expect(
    page.getByRole("main").getByRole("link", { name: order.number }).first(),
  ).toBeVisible();

  await page.goto(order.url);
  await changeStatus(page, "Przekaż do kontroli", "Kontrola jakości");
});

test("widok „Diagnostyka” pokazuje zlecenia jeszcze bez raportu", async ({ page }) => {
  const order = await newOrder(page);
  const view = `/zlecenia?widok=diagnostyka&q=${encodeURIComponent(order.number)}`;
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: order.number });

  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await page.goto(view);
  await expect(row).toContainText("Oczekuje na diagnostykę");

  await page.goto(order.url);
  await changeStatus(page, "Rozpocznij diagnostykę", "W diagnostyce");
  await page.goto(view);
  await expect(row).toContainText("W diagnostyce");
  await row.getByRole("link", { name: order.number }).click();
  await expect(page).toHaveURL(/filtr=diagnozy/);
  await openEntry(page, "Diagnoza");
  await expect(form(page).getByLabel("Ustalenia")).toBeVisible();
});

test("D22: zamknięte zlecenie nie przyjmuje raportów", async ({ page }) => {
  const order = await newOrder(page);
  await changeStatus(page, "Anuluj zlecenie", "Anulowane", "rezygnacja");
  await expect(page.getByRole("button", { name: "+ Dodaj wpis" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Popraw" })).toHaveCount(0);
  await page.goto(`${order.url}?formularz=diagnoza`);
  await expect(page.getByRole("button", { name: "Zapisz raport" })).toHaveCount(0);
});

import { expect, test, type Page } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Kolejka${id}`, phone: `3${id}` });
  await page.getByLabel("Numer seryjny").fill(`SER-${id}`);
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const number = await page.getByRole("heading", { level: 1 }).innerText();
  return { id, number, url: page.url().split("?")[0]! };
}

async function changeStatus(page: Page, status: string, note = "") {
  await page.getByLabel("Nowy status").selectOption({ label: status });
  await page.getByLabel("Notatka").fill(note);
  await page.getByRole("button", { name: "Zmień status" }).click();
}

const current = (page: Page) => page.getByTestId("order-status");

test("T13, T17: nieprzypisane, przypisanie technika, kolejka i historia", async ({ page }) => {
  const order = await newOrder(page);
  await page.goto(`/zlecenia/nieprzypisane?q=${encodeURIComponent(order.number)}`);
  await expect(page.getByRole("main").getByRole("link", { name: order.number })).toBeVisible();

  await page.goto(order.url);
  await page.getByLabel("Zmień technika").selectOption({ label: "Kuba" });
  await page.getByRole("button", { name: "Zapisz technika" }).click();
  await expect(page.getByRole("main")).toContainText("Technik zapisany.");

  await page.goto(`/zlecenia/nieprzypisane?q=${encodeURIComponent(order.number)}`);
  await expect(page.getByRole("main")).toContainText("Brak zleceń.");
  await page.goto(`/kolejki?q=${encodeURIComponent(order.number)}`);
  await expect(
    page.getByRole("region", { name: "Kuba" }).getByRole("link", { name: order.number }),
  ).toBeVisible();

  await page.goto(order.url);
  await page.getByLabel("Zmień technika").selectOption({ label: "Mateusz" });
  await page.getByRole("button", { name: "Zapisz technika" }).click();
  await expect(page.getByTestId("order-technician")).toHaveText("Technik: Mateusz");
  await page.getByRole("link", { name: "Historia" }).click();
  const assignments = page
    .getByRole("region", { name: "Historia zlecenia" })
    .getByRole("listitem")
    .filter({ hasText: "Technik" });
  await expect(assignments).toHaveText([/Technik: Kuba/, /Technik: Mateusz/]);
});

test("T18, T32: zmiany statusu z notatką, historia, anulowanie i zwrot", async ({ page }) => {
  const order = await newOrder(page);
  await changeStatus(page, "Oczekuje na diagnostykę");
  await expect(current(page)).toHaveText("Oczekuje na diagnostykę");
  await changeStatus(page, "W diagnostyce");
  await changeStatus(page, "Oczekuje na decyzję klienta");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Dodaj notatkę");
  await expect(current(page)).toHaveText("W diagnostyce");
  await changeStatus(page, "Oczekuje na decyzję klienta", "akceptacja kosztu");
  await expect(current(page)).toHaveText("Oczekuje na decyzję klienta");
  await changeStatus(page, "Anulowane", "rezygnacja klienta");
  await expect(current(page)).toHaveText("Anulowane");
  await expect(page.getByRole("button", { name: "Zmień status" })).toHaveCount(0);

  await page.getByRole("link", { name: "Historia" }).click();
  const history = page.getByRole("region", { name: "Historia zlecenia" });
  await expect(history.getByRole("listitem").filter({ hasText: "Status:" })).toHaveCount(4);
  await expect(history).toContainText("akceptacja kosztu");
  await expect(history).toContainText("rezygnacja klienta");

  await page.goto(`/zlecenia?widok=zwrot&q=${encodeURIComponent(order.number)}`);
  await expect(page.getByRole("main").getByRole("link", { name: order.number })).toBeVisible();
});

test("druga karta ze starym statusem dostaje odmowę", async ({ page, context }) => {
  const order = await newOrder(page);
  const second = await context.newPage();
  await second.goto(order.url);
  await changeStatus(page, "Oczekuje na diagnostykę");
  await expect(current(page)).toHaveText("Oczekuje na diagnostykę");
  await changeStatus(second, "Anulowane", "za późno");
  await expect(second.getByRole("main").getByRole("alert")).toContainText("w międzyczasie");
});

test("wyszukiwarka: skrót klawiszowy i numer seryjny", async ({ page }) => {
  const order = await newOrder(page);
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Szukaj zlecenia" });
  // Skrót działa dopiero po uruchomieniu skryptów strony; na wolnej maszynie trzeba go ponowić.
  await expect(async () => {
    await page.keyboard.press("ControlOrMeta+k");
    await expect(search).toBeFocused({ timeout: 250 });
  }).toPass();
  await search.fill(`ser-${order.id}`);
  await search.press("Enter");
  await expect(page).toHaveURL(/\/zlecenia\?q=/);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: order.number })).toBeVisible();
});

test("Dziś: liczby i listy prowadzą do zleceń", async ({ page }) => {
  const order = await newOrder(page);
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Dziś");
  for (const name of [
    "Po terminie",
    "Bez technika",
    "Do odbioru",
    "Otwarte",
    "Przyjęte dzisiaj",
    "Przyjęte w miesiącu",
  ]) {
    await expect(main.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  for (const [name, color] of [
    ["Po terminie", "rgb(189, 48, 48)"],
    ["Do odbioru", "rgb(18, 107, 75)"],
  ]) {
    const value = main
      .getByRole("link", { name: new RegExp(`^${name}`) })
      .locator("span")
      .last();
    await expect(value).toHaveCSS("color", color!);
  }
  await expect(main.getByRole("region", { name: "W toku" })).toBeVisible();
  await expect(main.getByRole("region", { name: "Wymaga reakcji" })).toBeVisible();
  await page.goto(`/zlecenia?widok=reakcja&q=${encodeURIComponent(order.number)}`);
  await expect(main.getByRole("link", { name: order.number })).toBeVisible();
  await page.goto("/");
  await main.getByRole("link", { name: /^Bez technika/ }).click();
  await expect(page).toHaveURL(/widok=nieprzypisane/);
});

import { expect, test, type Page } from "@playwright/test";
import { changeStatus, confirmStatus, openStatus } from "./helpers";
import { fillOrder, goToStep, nextStep, saveOrder, unique } from "./order-form";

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

const side = (page: Page, name: string) => page.getByRole("group", { name, exact: true });

test("karty boczne: dokumenty, urządzenie, klient i technik", async ({ page }) => {
  const id = unique();
  const create = async () => {
    await page.goto("/zlecenia/nowe");
    await fillOrder(page, { type: "laptop", lastName: `Boczny${id}`, phone: `2${id}` });
    await goToStep(page, "Urządzenie");
    await page.getByLabel("zasilacz", { exact: true }).check();
    await goToStep(page, "Usterka i usługi");
    await page.getByLabel("Naprawa", { exact: true }).check();
    await page.getByLabel("Opis: Naprawa").fill("x");
    await saveOrder(page);
  };
  await create();
  const documents = side(page, "Dokumenty");
  await expect(
    documents.getByRole("link", { name: /Potwierdzenie przyjęcia, wersja 1/ }),
  ).toBeVisible();
  await expect(async () => {
    await documents.getByRole("button", { name: "Wystaw nową wersję przyjęcia" }).click();
    await expect(documents.getByRole("link", { name: /przyjęcia, wersja 2/ })).toBeVisible({
      timeout: 3000,
    });
  }).toPass();

  const device = side(page, "Urządzenie i akcesoria");
  await device.locator("summary").click();
  await expect(device).toContainText("zasilacz");

  await expect(device).toBeVisible();

  await page.goto("/zlecenia/nowe");
  await page.getByLabel("Istniejący klient").check();
  await page.getByLabel("Szukaj klienta").fill(`2${id}`);
  await page.getByRole("button", { name: "Szukaj klienta" }).click();
  await page.getByRole("radio", { name: new RegExp(`Boczny${id}`) }).check();
  await nextStep(page, "Urządzenie");
  await page.getByLabel("Typ urządzenia").selectOption("gpu");
  await page.getByLabel("Co z danymi").selectOption("not_applicable");
  await nextStep(page, "Usterka i usługi");
  await page.getByLabel("Opis usterki").fill("druga sprawa");
  await page.getByLabel("Osoba przyjmująca").selectOption({ label: "Wiktor" });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const client = side(page, "Klient");
  await client.locator("summary").click();
  await expect(client).toContainText("Wcześniejsze zlecenia: 1");

  await page.getByLabel("Zmień technika").selectOption({ label: "Kuba" });
  await page.getByRole("button", { name: "Zapisz technika" }).click();
  await expect(page.getByRole("main")).toContainText("Technik zapisany.");
  await expect(page.getByTestId("order-technician")).toHaveText("Technik: Kuba");
});

test("zamiast zakładek jeden ekran; stare adresy prowadzą dalej", async ({ page }) => {
  const order = await newOrder(page);
  await page.goto(`${order.url}?zakladka=dziennik`);
  await expect(page).toHaveURL(/\?filtr=prace$/);
  await expect(page.getByRole("navigation", { name: "Zakładki zlecenia" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Przebieg" })).toBeVisible();

  const response = await page.goto(`${order.url}?formularz=wydanie`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("button", { name: "Wydaj sprzęt" })).toHaveCount(0);
});

test("„popraw” z obcym identyfikatorem daje zwykły nowy wpis", async ({ page }) => {
  const order = await newOrder(page);
  await page.goto(`${order.url}?formularz=praca`);
  const form = page.getByRole("region", { name: "Nowy wpis" });
  await form.getByLabel("Pracownik").selectOption({ label: "Mateusz" });
  await form.getByLabel("Czynność").selectOption({ label: "Testowanie" });
  await form.getByLabel("Notatka").fill("pierwszy");
  await form.getByRole("button", { name: "Zapisz wpis" }).click();
  await expect(form.getByLabel("Notatka")).toHaveValue("");

  await page.goto(`${order.url}?formularz=praca&popraw=00000000-0000-4000-8000-000000000000`);
  await expect(form.getByLabel("Rodzaj wpisu").locator("option:checked")).toHaveText(
    "Nowy, bez korekty",
  );
});

test("„←” wraca na tę samą listę, a bez historii na listę zleceń", async ({ page }) => {
  const order = await newOrder(page);
  const main = page.getByRole("main");
  const number = await page.getByTestId("order-number").innerText();
  await expect(main.getByRole("link", { name: "← Zlecenia" })).toHaveAttribute("href", "/zlecenia");

  const list = `/zlecenia?widok=wszystkie&priorytet=normal&q=${encodeURIComponent(number)}`;
  await page.goto(list);
  await main.getByRole("link", { name: number }).click();
  await expect(page.getByTestId("order-number")).toHaveText(number);
  const back = main.getByRole("link", { name: "← Zlecenia" });
  await expect(back).toHaveAttribute("href", list);
  await back.click();
  await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === list);

  await page.goto("/");
  await page.goto(order.url);
  await expect(main.getByRole("link", { name: "← Dziś" })).toHaveAttribute("href", "/");

  await page.evaluate(() => sessionStorage.setItem("servicedesk:lista", "//example.com"));
  await page.reload();
  await expect(main.getByRole("link", { name: "← Zlecenia" })).toHaveAttribute("href", "/zlecenia");
});

test("telefon: pasek akcji na dole, a długie teksty nie rozpychają ekranu", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Tel${id}`.padEnd(80, "a"), phone: `3${id}` });
  await page.getByLabel("Opis usterki").fill("x".repeat(600));
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  await page.goto(page.url().split("?")[0]!);

  const main = page.getByRole("main");
  const primary = main.getByRole("button", { name: "Przekaż do diagnostyki" });
  await expect(page.getByRole("navigation", { name: "Menu główne" })).toBeHidden();
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  expect(await width()).toBeLessThanOrEqual(375);
  for (const part of [
    page.getByTestId("order-number"),
    page.getByRole("heading", { level: 1 }),
    page.getByTestId("order-status"),
    page.getByRole("heading", { name: "Zgłoszona usterka" }),
    primary,
  ]) {
    const box = (await part.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(812);
  }
  const bar = page.getByTestId("order-actions");
  expect((await primary.boundingBox())!.width).toBeGreaterThan(330);
  await expect(bar.getByRole("button", { name: "+ Wpis" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Stoper" })).toHaveAttribute("href", "#stoper");
  await expect(bar.getByRole("button", { name: "Więcej działań" })).toBeVisible();

  const fault = main.getByText("x".repeat(600));
  const clipped = (await fault.boundingBox())!.height;
  await main.getByRole("button", { name: "Pokaż całość" }).click();
  expect((await fault.boundingBox())!.height).toBeGreaterThan(clipped);
  expect(await width()).toBeLessThanOrEqual(375);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const last = (await side(page, "Dokumenty").boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual((await bar.boundingBox())!.y);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("navigation", { name: "Menu główne" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "+ Wpis" })).toBeHidden();
  await expect(main.getByRole("button", { name: "Pokaż całość" })).toBeHidden();
});

test("jak w makiecie: akcje pod usterką, ramki przycisków i widoczne zwijanie", async ({
  page,
}) => {
  const order = await newOrder(page);
  const main = page.getByRole("main");
  const print = main.getByRole("link", { name: "Drukuj potwierdzenie przyjęcia" });
  await expect(print).toBeVisible();
  await page.goto(order.url);
  await expect(page.getByTestId("order-status")).toBeVisible();
  await expect(print).toHaveCount(0);

  const actions = page.getByTestId("order-actions");
  await expect(actions.getByRole("button", { name: "+ Dodaj wpis" })).toBeVisible();
  const feed = page.getByRole("region", { name: "Przebieg" });
  await expect(feed.getByRole("button", { name: "+ Dodaj wpis" })).toHaveCount(0);

  for (const name of ["+ Dodaj wpis", "Więcej działań"]) {
    await expect(actions.getByRole("button", { name })).not.toHaveCSS(
      "border-top-color",
      "rgba(0, 0, 0, 0)",
    );
  }
  await expect(side(page, "Klient").locator("summary")).toContainText("▸");
  await expect(feed.getByRole("listitem").first()).toContainText(/dziś \d{2}:\d{2}/);
});

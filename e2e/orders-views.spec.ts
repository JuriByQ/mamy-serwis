import { expect, test, type Page } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Widok${id}`, phone: `4${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const number = await page.getByRole("heading", { level: 1 }).innerText();
  return { number, url: page.url().split("?")[0]! };
}

const main = (page: Page) => page.getByRole("main");
const row = (page: Page, number: string) => main(page).getByRole("link", { name: number });

test("domyślnie otwarte; zamknięte widać w szukaniu i we „Wszystkie”", async ({ page }) => {
  const order = await newOrder(page);
  await page.goto("/zlecenia");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zlecenia");
  await expect(main(page).getByRole("link", { name: "Otwarte", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goto(order.url);
  await page.getByLabel("Nowy status").selectOption({ label: "Anulowane" });
  await page.getByRole("region", { name: "Status" }).getByLabel("Notatka").fill("x");
  await page.getByRole("button", { name: "Zmień status" }).click();
  await expect(page.getByTestId("order-status")).toHaveText("Anulowane");

  await page.goto("/zlecenia");
  await expect(row(page, order.number)).toHaveCount(0);
  for (const query of [
    `?q=${encodeURIComponent(order.number)}`,
    `?widok=wszystkie&q=${encodeURIComponent(order.number)}`,
  ]) {
    await page.goto(`/zlecenia${query}`);
    await expect(row(page, order.number)).toBeVisible();
  }
});

test("filtr działa od razu, a „Wstecz” przywraca pole", async ({ page }) => {
  await page.goto("/zlecenia");
  const priority = main(page).getByLabel("Priorytet");
  await expect(async () => {
    await priority.selectOption({ label: "Pilny" });
    await expect(page).toHaveURL(/priorytet=urgent/, { timeout: 1000 });
  }).toPass();
  await page.goBack();
  await expect(page).not.toHaveURL(/priorytet=/);
  await expect(priority.locator("option:checked")).toHaveText("Wszystkie");
});

test("według techników: nieprzypisane i po przypisaniu", async ({ page }) => {
  const order = await newOrder(page);
  const query = `q=${encodeURIComponent(order.number)}`;
  await page.goto(`/zlecenia?${query}`);
  await main(page).getByRole("link", { name: "Według techników" }).click();
  await expect(page).toHaveURL(/tryb=technicy/);
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  await expect(column("Nieprzypisane").getByRole("link", { name: order.number })).toBeVisible();
  const card = column("Nieprzypisane").getByRole("listitem").filter({ hasText: order.number });
  await expect(card.getByRole("paragraph").first()).toHaveText(/^Laptop · Widok/);

  await page.goto(order.url);
  await page.getByLabel("Zmień technika").selectOption({ label: "Kuba" });
  await page.getByRole("button", { name: "Zapisz technika" }).click();
  await expect(page.getByRole("main")).toContainText("Technik zapisany.");
  await page.goto(`/zlecenia?tryb=technicy&${query}`);
  await expect(column("Kuba").getByRole("link", { name: order.number })).toBeVisible();
  await expect(column("Nieprzypisane").getByRole("link", { name: order.number })).toHaveCount(0);
});

test("śmieci w adresie dają ekran domyślny", async ({ page }) => {
  const response = await page.goto("/zlecenia?widok=x&tryb=x&typ=x&status=x");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zlecenia");
});

test("aktywność: dokumenty, prace i diagnozy prowadzą do zlecenia", async ({ page }) => {
  const order = await newOrder(page);
  // Potwierdzenie przyjęcia wystawia się przy zapisie zlecenia.
  await page.goto(`${order.url}?zakladka=dziennik`);
  const work = page.getByRole("region", { name: "Nowy wpis" });
  await work.getByLabel("Pracownik").selectOption({ label: "Mateusz" });
  await work.getByLabel("Czynność").selectOption({ label: "Testowanie" });
  await work.getByLabel("Notatka").fill(`praca ${order.number}`);
  await work.getByRole("button", { name: "Zapisz wpis" }).click();
  await expect(work.getByLabel("Notatka")).toHaveValue("");

  await page.goto(`${order.url}?zakladka=diagnostyka`);
  const report = page.getByRole("region", { name: "Nowy raport" });
  await report.getByLabel("Technik").selectOption({ label: "Mateusz" });
  await report.getByLabel("Wynik").selectOption({ index: 1 });
  await report.getByRole("button", { name: "Zapisz raport" }).click();
  await expect(report).toContainText("Raport zapisany.");

  await page.goto("/zlecenia?tryb=aktywnosc");
  await expect(row(page, order.number).first()).toHaveAttribute("href", /zakladka=diagnostyka/);
  await main(page).getByRole("link", { name: "Prace", exact: true }).click();
  await expect(row(page, order.number).first()).toHaveAttribute("href", /zakladka=dziennik/);
  await expect(main(page)).toContainText(`praca ${order.number}`);
  await main(page).getByRole("link", { name: "Dokumenty", exact: true }).click();
  await expect(main(page)).toContainText(order.number);
});

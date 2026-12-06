import { expect, test, type Page } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page, prefix: string) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `${prefix}${id}`, phone: `6${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  return { url: page.url().split("?")[0]!, name: `${prefix}${id}` };
}

test("E4: edycja terminu, priorytetu i urządzenia z panelu bocznego", async ({ page }) => {
  await newOrder(page, "Edycja");
  const side = page.getByRole("region", { name: "Zlecenie", exact: true });

  await side.getByRole("button", { name: "Edytuj termin i priorytet" }).click();
  const form = page.getByRole("form", { name: "Edycja terminu i priorytetu" });
  await form.getByLabel("Termin").fill("2027-01-15");
  await form.getByLabel("Priorytet").selectOption({ label: "Pilny" });
  await form.getByRole("button", { name: "Zapisz", exact: true }).click();
  await expect(side).toContainText("Pilny");
  await expect(side).toContainText("15.01.2027");

  const device = page.locator("details#urzadzenie");
  await device.locator("summary").click();
  await device.getByRole("button", { name: "Edytuj urządzenie" }).click();
  await device
    .getByRole("form", { name: "Edycja urządzenia" })
    .getByLabel("Model")
    .fill("Zmieniony model");
  await device.getByRole("button", { name: "Zapisz urządzenie" }).click();
  await expect(device).toContainText("Zmieniony model");
});

test("E4: admin usuwa zlecenie z powodem, znika z list, a potem je przywraca", async ({ page }) => {
  const { url, name } = await newOrder(page, "Usuwanie");
  const number = await page.getByTestId("order-number").innerText();

  await page.getByRole("button", { name: "Więcej działań" }).click();
  await page.getByRole("menuitem", { name: "Usuń zlecenie" }).click();
  const dialog = page.getByRole("dialog", { name: "Usuń zlecenie" });
  await dialog.getByRole("button", { name: "Usuń zlecenie" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Podaj powód usunięcia.");
  await dialog.getByLabel("Powód usunięcia (wymagany)").fill("Zdublowane zlecenie");
  await dialog.getByRole("button", { name: "Usuń zlecenie" }).click();

  // Usunięte jest zamrożone, ale admin je widzi i może przywrócić.
  const banner = page.getByRole("region", { name: "Zlecenie usunięte" });
  await expect(banner).toContainText("Powód: Zdublowane zlecenie");
  await expect(page.getByRole("button", { name: "Więcej działań" })).toHaveCount(0);

  await page.goto(`/zlecenia?widok=wszystkie&q=${name}`);
  await expect(page.getByRole("main")).not.toContainText(number);
  await page.goto("/zlecenia/usuniete");
  const list = page.getByRole("list", { name: "Usunięte zlecenia" });
  await expect(list).toContainText(number);
  await expect(list).toContainText("Zdublowane zlecenie");

  await page.goto(url);
  await page.getByRole("button", { name: "Przywróć zlecenie" }).click();
  await expect(page.getByRole("region", { name: "Zlecenie usunięte" })).toHaveCount(0);
  await expect(page.getByTestId("order-number")).toHaveText(number);

  await page.goto(`/zlecenia?widok=wszystkie&q=${name}`);
  await expect(page.getByRole("main")).toContainText(number);
  await page.goto("/zlecenia/usuniete");
  await expect(page.getByRole("main")).not.toContainText(number);
});

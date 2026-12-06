import { expect, test, type Page } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page, prefix: string) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `${prefix}${id}`, phone: `5${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
}

test("E3: szablon można dodać, edytować, wyłączyć i włączyć, a lista się filtruje", async ({
  page,
}) => {
  const name = `Szablon E2E ${unique()}`;
  await page.goto("/ustawienia");
  const form = page.getByRole("heading", { name: "Nowy szablon" }).locator("..");

  // Pusta nazwa jest odrzucona.
  await form.getByRole("button", { name: "Dodaj szablon" }).click();
  await expect(form.getByRole("alert")).toContainText("Podaj nazwę.");

  await form.getByLabel("Nazwa").fill(name);
  await form.getByLabel("Treść").fill("Pierwsza treść");
  await form.getByLabel("Kategoria").selectOption({ label: "Zalecenia" });
  await form.getByRole("button", { name: "Dodaj szablon" }).click();
  const row = page.getByRole("listitem", { name: `Szablon: ${name}` });
  await expect(row).toContainText("Zalecenia · Wewnętrzny");

  // Komunikat dla klienta ma widoczność wymuszoną.
  await expect(form.getByLabel("Nazwa")).toHaveValue("");
  await form.getByLabel("Kategoria").selectOption({ label: "Komunikaty dla klienta" });
  await expect(form.getByLabel("Widoczność")).toBeDisabled();

  await row.getByRole("button", { name: "Edytuj" }).click();
  await row.getByLabel("Treść").fill("Druga treść");
  await row.getByRole("button", { name: "Zapisz szablon" }).click();
  await expect(row).toContainText("Druga treść");

  await row.getByRole("button", { name: "Wyłącz" }).click();
  await expect(row).toContainText("wyłączony");
  await page.getByLabel("Pokaż wyłączone").uncheck();
  await expect(row).toHaveCount(0);
  await page.getByLabel("Pokaż wyłączone").check();
  await row.getByRole("button", { name: "Włącz" }).click();
  await expect(row).not.toContainText("wyłączony");

  await page.getByLabel("Szukaj szablonu").fill(name);
  await expect(
    page.getByRole("list", { name: "Lista szablonów" }).getByRole("listitem"),
  ).toHaveCount(1);
});

test("E3: wybierak wstawia kopię tekstu, niczego nie publikuje i nie podaje klientowi tekstów wewnętrznych", async ({
  page,
}) => {
  const internal = `Wewn E2E ${unique()}`;
  await page.goto("/ustawienia");
  const form = page.getByRole("heading", { name: "Nowy szablon" }).locator("..");
  await form.getByLabel("Nazwa").fill(internal);
  await form.getByLabel("Treść").fill("Tylko dla serwisu");
  await form.getByLabel("Kategoria").selectOption({ label: "Czynności serwisowe" });
  await form.getByRole("button", { name: "Dodaj szablon" }).click();
  await expect(page.getByRole("listitem", { name: `Szablon: ${internal}` })).toBeVisible();

  await newOrder(page, "Szablon");
  const section = page.locator("details#dla-klienta");
  await section.locator("summary").click();

  // Komunikat dla klienta: tylko szablony „dla klienta”.
  await section.getByRole("button", { name: "Wstaw szablon" }).click();
  const picker = section.getByRole("group", { name: "Szablony" });
  await expect(picker.getByRole("button", { name: /Gotowe do odbioru/ })).toBeVisible();
  await expect(picker).not.toContainText(internal);
  await picker.getByLabel("Szukaj szablonu").fill("odbioru");
  await picker.getByRole("button", { name: /Gotowe do odbioru/ }).click();
  const text = section.getByLabel("Nowy komunikat dla klienta");
  await expect(text).toHaveValue("Urządzenie jest gotowe do odbioru.");
  // Wstawienie nie zapisuje ani nie publikuje.
  await expect(section.getByRole("list", { name: "Komunikaty dla klienta" })).toHaveCount(0);
  await section.getByRole("button", { name: "Zapisz szkic" }).click();
  await expect(section.getByRole("list", { name: "Komunikaty dla klienta" })).toContainText(
    "Szkic",
  );
  await expect(section.getByRole("group", { name: "Podgląd dla klienta" })).toContainText(
    "Brak opublikowanych komunikatów.",
  );

  // Notatka serwisu: szablon wewnętrzny jest dostępny i wstawia się do pola.
  const notes = page.getByRole("region", { name: "Stoper" }).locator("details");
  if ((await notes.getAttribute("open")) === null) await notes.locator("summary").click();
  await notes.getByRole("button", { name: "Wstaw szablon" }).click();
  await notes.getByLabel("Szukaj szablonu").fill(internal);
  await notes.getByRole("button", { name: new RegExp(internal) }).click();
  await expect(notes.getByLabel("Dodaj punkt do notatki")).toHaveValue("Tylko dla serwisu");
});

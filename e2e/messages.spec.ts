import { expect, test, type Page } from "@playwright/test";
import { confirmStatus, openForm } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page, prefix: string) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `${prefix}${id}`, phone: `4${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
}

async function openSection(page: Page) {
  const section = page.locator("details#dla-klienta");
  await section.locator("summary").click();
  await expect(section).toHaveAttribute("open", "");
  return section;
}

test("E2b: szkic, publikacja, poprawka, wycofanie i podgląd komunikatu dla klienta", async ({
  page,
}) => {
  await newOrder(page, "Komunikat");
  const section = await openSection(page);
  const list = section.getByRole("list", { name: "Komunikaty dla klienta" });
  const preview = section.getByRole("group", { name: "Podgląd dla klienta" });

  await expect(section).toContainText("Komunikat statusu: Przyjęliśmy urządzenie do serwisu");
  await expect(preview).toContainText("Brak opublikowanych komunikatów.");

  // Pusty szkic jest odrzucony, poprawny trafia na listę jako szkic, którego klient nie widzi.
  await section.getByRole("button", { name: "Zapisz szkic" }).click();
  await expect(section.getByRole("alert")).toContainText("Wpisz treść komunikatu.");
  await section.getByLabel("Nowy komunikat dla klienta").fill("Odbiór w piątek");
  await section.getByRole("button", { name: "Zapisz szkic" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("Szkic");
  await expect(preview).toContainText("Brak opublikowanych komunikatów.");

  await list.getByRole("button", { name: "Publikuj" }).click();
  await expect(list).toContainText("Opublikowany");
  await expect(preview).toContainText("• Odbiór w piątek");

  // Poprawka to szkic obok opublikowanego; publikacja poprawki zastępuje starą wersję.
  await list.getByRole("button", { name: "Popraw" }).click();
  await section.getByLabel("Treść poprawki").fill("Odbiór w sobotę");
  await section.getByRole("button", { name: "Zapisz poprawkę" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(preview).toContainText("Odbiór w piątek");
  await list
    .getByRole("listitem")
    .filter({ hasText: "Poprawka (szkic)" })
    .getByRole("button", { name: "Publikuj" })
    .click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(preview).toContainText("• Odbiór w sobotę");
  await expect(preview).not.toContainText("Odbiór w piątek");

  // „Użyj jako komunikatu” zapisuje tekst statusu jako szkic; wycofanie po potwierdzeniu.
  await section.getByRole("button", { name: "Użyj jako komunikatu" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await list
    .getByRole("listitem")
    .filter({ hasText: "Przyjęliśmy urządzenie" })
    .getByRole("button", { name: "Odrzuć" })
    .click();
  await list.getByRole("button", { name: "Tak, odrzuć" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);

  // Przebieg ma filtr „Klient” z historią.
  await page
    .getByRole("navigation", { name: "Filtr przebiegu" })
    .getByRole("link", { name: "Klient" })
    .click();
  await expect(page).toHaveURL(/filtr=klient/);
  const feed = page.getByRole("region", { name: "Przebieg" });
  await expect(feed).toContainText("Komunikat dla klienta: szkic");
  await expect(feed).toContainText("Komunikat dla klienta: opublikowano");
  await expect(feed).toContainText("Komunikat dla klienta: wycofano");
});

test("E2b: na wydruk zwrotu trafia tylko wybrany komunikat, a powód zwrotu jest dla klienta", async ({
  page,
}) => {
  await newOrder(page, "Zwrot");
  const section = await openSection(page);
  const list = section.getByRole("list", { name: "Komunikaty dla klienta" });
  for (const text of ["Wybrany komunikat", "Pominięty komunikat"]) {
    await section.getByLabel("Nowy komunikat dla klienta").fill(text);
    await section.getByRole("button", { name: "Zapisz szkic" }).click();
    await list
      .getByRole("listitem")
      .filter({ hasText: text })
      .getByRole("button", { name: "Publikuj" })
      .click();
    await expect(list.getByRole("listitem").filter({ hasText: text })).toContainText(
      "Opublikowany",
    );
  }

  await confirmStatus(page, "Anuluj zlecenie", "wewnętrzna przyczyna anulowania");
  await openForm(page, "Zwróć sprzęt", "Zwrot sprzętu");
  const release = page.getByRole("region", { name: "Zwrot sprzętu" });
  await release.getByLabel("Kto wydał").selectOption({ label: "Wiktor" });
  await release.getByLabel("Powód zwrotu (zobaczy go klient)").fill("Klient zrezygnował");
  await release.getByLabel("Wybrany komunikat").check();
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await page.getByRole("link", { name: "Drukuj dokument wydania" }).click();

  const sheet = page.getByRole("article");
  await expect(sheet).toContainText("Informacje dla klienta");
  await expect(sheet).toContainText("Wybrany komunikat");
  await expect(sheet).toContainText("Klient zrezygnował");
  await expect(sheet).not.toContainText("Pominięty komunikat");
  await expect(sheet).not.toContainText("wewnętrzna przyczyna anulowania");
});

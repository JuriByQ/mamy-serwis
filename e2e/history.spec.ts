import { expect, test, type Page } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

async function changeStatus(page: Page, label: string, note = "") {
  await page.getByLabel("Nowy status").selectOption({ label });
  await page.getByRole("region", { name: "Status" }).getByLabel("Notatka").fill(note);
  await page.getByRole("button", { name: "Zmień status" }).click();
  await expect(page.getByTestId("order-status")).toHaveText(label);
}

test("D26, D27: oś czasu, zwrot, zamknięty technik i zmiany klienta", async ({ page }) => {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Historia${id}`, phone: `5${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const url = page.url().split("?")[0]!;

  await changeStatus(page, "Oczekuje na diagnostykę");
  await page.goto(`${url}?zakladka=dziennik`);
  const form = page.getByRole("region", { name: "Nowy wpis" });
  await form.getByLabel("Pracownik").selectOption({ label: "Mateusz" });
  await form.getByLabel("Czynność").selectOption({ label: "Testowanie" });
  await form.getByLabel("Notatka").fill("test zasilacza");
  await form.getByRole("button", { name: "Zapisz wpis" }).click();
  await expect(form.getByLabel("Notatka")).toHaveValue("");

  await page.goto(url);
  await changeStatus(page, "Anulowane", "rezygnacja");
  await expect(page.getByRole("button", { name: "Zapisz technika" })).toHaveCount(0);
  await expect(page.getByRole("main")).toContainText("nie można zmienić technika");
  const release = page.getByRole("region", { name: "Zwrot sprzętu" });
  await release.getByLabel("Kto wydał").selectOption({ label: "Wiktor" });
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await expect(release).toHaveCount(0);

  await page.getByRole("link", { name: "Historia", exact: true }).click();
  const events = page.getByRole("region", { name: "Historia zlecenia" }).getByRole("listitem");
  await expect(events).toHaveText([
    /Przyjęcie \(przyjął: Wiktor\)/,
    /Dokument: Potwierdzenie przyjęcia, wersja 1/,
    /Status: Przyjęte → Oczekuje na diagnostykę/,
    /Dziennik: Testowanie \(Mateusz\)test zasilacza/,
    /Status: Oczekuje na diagnostykę → Anulowanerezygnacja/,
    new RegExp(`Zwrot sprzętu \\(wydał: Wiktor, odebrał: Historia${id}\\)`),
    /Dokument: Potwierdzenie wydania, wersja 1/,
  ]);

  await page.getByRole("link", { name: `Historia${id}`, exact: true }).click();
  const changes = page.getByRole("region", { name: "Historia zmian" });
  await expect(changes.getByRole("listitem")).toHaveText([/Dodano klienta/]);
  await page.getByLabel("Uwagi").fill("woli SMS");
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await expect(changes.getByRole("listitem")).toHaveText([/Zmieniono: Uwagi/, /Dodano klienta/]);
  await expect(changes).not.toContainText("woli SMS");
});

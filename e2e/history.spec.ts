import { expect, test } from "@playwright/test";
import { changeStatus, feedItems, openForm } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

test("D26, D27: oś czasu, zwrot, zamknięty technik i zmiany klienta", async ({ page }) => {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Historia${id}`, phone: `5${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const url = page.url().split("?")[0]!;

  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await page.goto(`${url}?formularz=praca`);
  const form = page.getByRole("region", { name: "Nowy wpis" });
  await form.getByLabel("Pracownik").selectOption({ label: "Mateusz" });
  await form.getByLabel("Czynność").selectOption({ label: "Testowanie" });
  await form.getByLabel("Notatka").fill("test zasilacza");
  await form.getByRole("button", { name: "Zapisz wpis" }).click();
  await expect(form.getByLabel("Notatka")).toHaveValue("");

  await page.goto(url);
  await changeStatus(page, "Anuluj zlecenie", "Anulowane", "rezygnacja");
  await expect(page.getByRole("button", { name: "Zapisz technika" })).toHaveCount(0);
  await expect(page.getByRole("main")).toContainText("nie można zmienić technika");
  await openForm(page, "Zwróć sprzęt", "Zwrot sprzętu");
  const release = page.getByRole("region", { name: "Zwrot sprzętu" });
  await release.getByLabel("Kto wydał").selectOption({ label: "Wiktor" });
  await release.getByLabel("Powód zwrotu (zobaczy go klient)").fill("Rezygnacja");
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await expect(release).toHaveCount(0);

  await expect(async () => {
    await page.getByRole("link", { name: "Od najstarszego" }).click();
    await expect(page).toHaveURL(/kolejnosc=najstarsze/, { timeout: 1000 });
  }).toPass();
  const events = feedItems(page);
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

import { expect, test } from "@playwright/test";
import { confirmStatus, feedItems } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

test("D25: play, pauza, zakończenie kroku i blokada zamknięcia", async ({ page }) => {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Stoper${id}`, phone: `6${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const url = page.url().split("?")[0]!;

  const stopwatch = page.getByRole("region", { name: "Stoper" });
  const step = stopwatch.getByRole("group", { name: "Diagnostyka", exact: true });
  const clock = step.getByRole("timer");

  const activity = stopwatch.getByLabel("Czynność");
  // Nowe zlecenie podpowiada naprawę; w stoperze jest jeden licznik naraz.
  await expect(activity.locator("option:checked")).toHaveText("Naprawa");
  await expect(async () => {
    await activity.selectOption({ label: "Diagnostyka" });
    await expect(step).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(stopwatch.getByRole("timer")).toHaveCount(1);
  await step.getByRole("button", { name: "Start" }).click();
  await expect(stopwatch.getByRole("alert")).toContainText("Wybierz technika.");
  await stopwatch.getByLabel("Technik").selectOption({ label: "Mateusz" });
  await step.getByRole("button", { name: "Start" }).click();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await expect(clock).not.toHaveText("00:00:00");
  await activity.selectOption({ label: "Testowanie" });
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await activity.selectOption({ label: "Diagnostyka" });

  await page.reload();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await expect(clock).not.toHaveText("00:00:00");
  await step.getByRole("button", { name: "Pauza" }).click();
  await expect(step.getByRole("button", { name: "Wznów" })).toBeVisible();
  const stopped = await clock.innerText();
  await page.waitForTimeout(1500);
  await expect(clock).toHaveText(stopped);

  const dialog = await confirmStatus(page, "Anuluj zlecenie", "x");
  await expect(dialog.getByRole("alert")).toContainText("Najpierw zakończ");
  await dialog.getByRole("button", { name: "Wróć" }).click();
  await expect(dialog).toBeHidden();

  // Po odświeżeniu technik zostaje podpowiedziany. Pomiar Mateusza to jego sesja: bez wybranego
  // technika widać go w osobnym wierszu i da się go wznowić.
  await expect(stopwatch.getByLabel("Technik").locator("option:checked")).toHaveText("Mateusz");
  await stopwatch.getByLabel("Technik").selectOption("");
  const session = stopwatch.getByRole("group", { name: "Diagnostyka, Mateusz", exact: true });
  await session.getByRole("button", { name: "Wznów" }).click();
  await expect(session.getByRole("button", { name: "Pauza" })).toBeVisible();
  await stopwatch.getByLabel("Technik").selectOption({ label: "Mateusz" });
  await step.getByRole("button", { name: "Zakończ krok" }).click();
  await expect(step.getByRole("button", { name: "Wznów" })).toBeVisible();
  await expect(step.getByLabel("Czas w minutach")).toHaveValue("1");
  await step.getByLabel("Notatka").fill("sprawdzone zasilanie");
  await step.getByRole("button", { name: "Zapisz do dziennika" }).click();
  await expect(clock).toHaveText("00:00:00");

  const testing = stopwatch.getByRole("group", { name: "Testowanie", exact: true });
  await activity.selectOption({ label: "Testowanie" });
  await testing.getByRole("button", { name: "Start" }).click();
  await testing.getByRole("button", { name: "Zakończ krok" }).click();
  await testing.getByRole("button", { name: "Odrzuć pomiar" }).click();
  await testing.getByRole("button", { name: "Tak, odrzuć" }).click();
  await expect(testing.getByRole("button", { name: "Zakończ krok" })).toHaveCount(0);

  await page.goto(`${url}?zakladka=dziennik`);
  await expect(page).toHaveURL(/filtr=prace/);
  const entries = feedItems(page, /Dziennik(, korekta)?:/);
  await expect(entries).toHaveCount(1);
  await expect(entries).toContainText("Dziennik: Diagnostyka, 1 min");
  await expect(entries).toContainText("sprawdzone zasilanie");
});

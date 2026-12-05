import { expect, test } from "@playwright/test";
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

  await step.getByRole("button", { name: "Play" }).click();
  await expect(stopwatch.getByRole("alert")).toContainText("Wybierz technika.");
  await stopwatch.getByLabel("Technik").selectOption({ label: "Mateusz" });
  await step.getByRole("button", { name: "Play" }).click();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await expect(clock).not.toHaveText("00:00:00");

  await page.reload();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await expect(clock).not.toHaveText("00:00:00");
  await step.getByRole("button", { name: "Pauza" }).click();
  await expect(step.getByRole("button", { name: "Play" })).toBeVisible();
  const stopped = await clock.innerText();
  await page.waitForTimeout(1500);
  await expect(clock).toHaveText(stopped);

  await page.getByLabel("Nowy status").selectOption({ label: "Anulowane" });
  await page.getByRole("region", { name: "Status" }).getByLabel("Notatka").fill("x");
  await page.getByRole("button", { name: "Zmień status" }).click();
  await expect(page.getByRole("region", { name: "Status" }).getByRole("alert")).toContainText(
    "Najpierw zakończ",
  );

  // Po odświeżeniu technik zostaje podpowiedziany, a wznowienie nie wymaga wyboru.
  await expect(stopwatch.getByLabel("Technik").locator("option:checked")).toHaveText("Mateusz");
  await stopwatch.getByLabel("Technik").selectOption("");
  await step.getByRole("button", { name: "Play" }).click();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await stopwatch.getByLabel("Technik").selectOption({ label: "Mateusz" });
  await step.getByRole("button", { name: "Zakończ krok" }).click();
  await expect(step.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(step.getByLabel("Czas w minutach")).toHaveValue("1");
  await step.getByLabel("Notatka").fill("sprawdzone zasilanie");
  await step.getByRole("button", { name: "Zapisz do dziennika" }).click();
  await expect(clock).toHaveText("00:00:00");

  const testing = stopwatch.getByRole("group", { name: "Testowanie", exact: true });
  await testing.getByRole("button", { name: "Play" }).click();
  await testing.getByRole("button", { name: "Zakończ krok" }).click();
  await testing.getByRole("button", { name: "Odrzuć pomiar" }).click();
  await testing.getByRole("button", { name: "Tak, odrzuć" }).click();
  await expect(testing.getByRole("button", { name: "Zakończ krok" })).toHaveCount(0);

  await page.goto(`${url}?zakladka=dziennik`);
  const entries = page.getByRole("region", { name: "Wpisy" }).getByRole("article");
  await expect(entries).toHaveCount(1);
  await expect(entries).toContainText("Diagnostyka · 1 min");
  await expect(entries).toContainText("sprawdzone zasilanie");
});

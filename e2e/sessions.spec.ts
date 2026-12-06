import { expect, test, type Page } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

// E6: sesje pracy. Te testy używają techników Kuba, Wiktor i Łukasz, bo D30 pozwala jednemu
// technikowi na jeden trwający pomiar, a testy chodzą równolegle na wspólnej bazie.

async function newOrder(page: Page, name: string) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `${name}${id}`, phone: `6${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  return page.url().split("?")[0]!;
}

const stopwatchOf = (page: Page) => page.getByRole("region", { name: "Stoper" });

async function chooseTechnician(page: Page, name: string) {
  const select = stopwatchOf(page).getByLabel("Technik");
  // Lista działa po uruchomieniu skryptów strony, stąd ponawianie.
  await expect(async () => {
    await select.selectOption({ label: name });
    await expect(select.locator("option:checked")).toHaveText(name, { timeout: 500 });
  }).toPass();
}

test("D30: technik ma jeden trwający pomiar; po pauzie zaczyna w innym zleceniu", async ({
  page,
}) => {
  const first = await newOrder(page, "SesjaA");
  const stopwatch = stopwatchOf(page);
  await chooseTechnician(page, "Kuba");
  const step = stopwatch.getByRole("group", { name: "Naprawa", exact: true });
  await step.getByRole("button", { name: "Start" }).click();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();

  const second = await newOrder(page, "SesjaB");
  await chooseTechnician(page, "Kuba");
  const other = stopwatch.getByRole("group", { name: "Naprawa", exact: true });
  await other.getByRole("button", { name: "Start" }).click();
  await expect(stopwatch.getByRole("alert")).toContainText("Technik ma trwający pomiar w zleceniu");
  await expect(other.getByRole("button", { name: "Start" })).toBeVisible();

  // Po pauzie w pierwszym zleceniu drugie da się rozpocząć.
  await page.goto(first);
  await chooseTechnician(page, "Kuba");
  await stopwatch
    .getByRole("group", { name: "Naprawa", exact: true })
    .getByRole("button", { name: "Pauza" })
    .click();
  await expect(
    stopwatch.getByRole("group", { name: "Naprawa", exact: true }).getByRole("button", {
      name: "Wznów",
    }),
  ).toBeVisible();

  await page.goto(second);
  await chooseTechnician(page, "Kuba");
  const retry = stopwatch.getByRole("group", { name: "Naprawa", exact: true });
  await retry.getByRole("button", { name: "Start" }).click();
  await expect(retry.getByRole("button", { name: "Pauza" })).toBeVisible();
  await retry.getByRole("button", { name: "Pauza" }).click();
  await expect(retry.getByRole("button", { name: "Wznów" })).toBeVisible();
});

test("D30: dwóch techników pracuje równolegle w jednym zleceniu, a nakład to suma", async ({
  page,
}) => {
  await newOrder(page, "Dwoch");
  const stopwatch = stopwatchOf(page);
  const step = stopwatch.getByRole("group", { name: "Naprawa", exact: true });

  await chooseTechnician(page, "Wiktor");
  await step.getByRole("button", { name: "Start" }).click();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();

  // Drugi technik ma własny wiersz; pomiar pierwszego nie blokuje startu.
  await chooseTechnician(page, "Łukasz");
  await step.getByRole("button", { name: "Start" }).click();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await expect(
    stopwatch.getByRole("group", { name: "Naprawa, Wiktor", exact: true }),
  ).toBeVisible();

  await page.reload();
  await page.locator("details#czasy > summary").click();
  const times = page.getByRole("list", { name: "Czas pracy techników" });
  await expect(times.getByRole("listitem")).toHaveCount(2);
  await expect(times).toContainText("Wiktor");
  await expect(times).toContainText("Łukasz");
  await expect(times).toContainText("sesje: 1");
  await expect(page.getByText("Odcinki pracy (2)")).toBeAttached();

  // E7: podsumowanie u góry i odcinki pomiaru w Przebiegu (filtr „Prace”).
  const summary = page.getByRole("region", { name: "Podsumowanie realizacji" });
  await expect(summary).toContainText("technicy: 2, sesje: 2");
  await page.getByRole("navigation", { name: "Filtr przebiegu" }).getByText("Prace").click();
  const feed = page.getByRole("region", { name: "Przebieg" });
  await expect(feed).toContainText("Pomiar: Wiktor, Naprawa");
  await expect(feed).toContainText("Pomiar: Łukasz, Naprawa");
  await expect(feed).toContainText("trwa");

  await chooseTechnician(page, "Łukasz");
  await step.getByRole("button", { name: "Pauza" }).click();
  await expect(step.getByRole("button", { name: "Wznów" })).toBeVisible();
  await chooseTechnician(page, "Wiktor");
  await step.getByRole("button", { name: "Pauza" }).click();
  await expect(step.getByRole("button", { name: "Wznów" })).toBeVisible();
});

test("D31: zmiana zmierzonego czasu wymaga uzasadnienia", async ({ page }) => {
  await newOrder(page, "Powod");
  const stopwatch = stopwatchOf(page);
  const step = stopwatch.getByRole("group", { name: "Naprawa", exact: true });
  await chooseTechnician(page, "Łukasz");
  await step.getByRole("button", { name: "Start" }).click();
  await expect(step.getByRole("button", { name: "Pauza" })).toBeVisible();
  await step.getByRole("button", { name: "Pauza" }).click();
  await expect(step.getByRole("button", { name: "Wznów" })).toBeVisible();

  await step.getByRole("button", { name: "Zakończ krok" }).click();
  // Przy zmierzonym czasie pole uzasadnienia się nie pojawia.
  await expect(step.getByLabel(/^Uzasadnienie zmiany czasu/)).toHaveCount(0);
  await step.getByLabel("Notatka").fill("naprawione");
  await step.getByLabel("Czas w minutach").fill("45");
  await expect(step.getByLabel(/^Uzasadnienie zmiany czasu/)).toBeVisible();
  await step.getByRole("button", { name: "Zapisz do dziennika" }).click();
  await expect(stopwatch.getByRole("alert")).toContainText("uzasadnienia");

  await step.getByLabel(/^Uzasadnienie zmiany czasu/).fill("zapomniana pauza");
  await step.getByRole("button", { name: "Zapisz do dziennika" }).click();
  await expect(step.getByRole("button", { name: "Wznów" })).toBeVisible();
  await expect(step.getByLabel("Czas w minutach")).toHaveCount(0);
});

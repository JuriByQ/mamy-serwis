import { expect, test, type Page } from "@playwright/test";
import { confirmStatus, openForm } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page, prefix: string) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `${prefix}${id}`, phone: `5${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  return page.url().split("?")[0]!;
}

function boxOf(page: Page) {
  const stopwatch = page.getByRole("region", { name: "Stoper" });
  const box = stopwatch.locator("details");
  return {
    stopwatch,
    box,
    input: box.getByLabel("Dodaj punkt do notatki"),
    points: box.getByRole("list", { name: /Punkty notatki/ }).getByRole("listitem"),
  };
}

test("U4: punkty notatki przy czynności, kolejność, wycofanie i szkic przy zakończeniu kroku", async ({
  page,
}) => {
  await newOrder(page, "Notatka");
  const { stopwatch, box, input, points } = boxOf(page);

  await expect(box).toContainText("Nie wpisuj haseł, PIN-ów ani kodów.");
  await expect(box).toContainText("Na wydruk trafia tylko to, co zaznaczysz.");

  // Pusty Enter nic nie dodaje; Enter nie uruchamia stopera.
  await input.press("Enter");
  await expect(points).toHaveCount(0);
  await input.fill("wymieniona pasta");
  await input.press("Enter");
  await expect(points).toHaveText(["• wymieniona pasta✕"]);
  await expect(input).toHaveValue("");
  await expect(stopwatch.getByRole("timer")).toHaveText("00:00:00");

  // Dwa szybkie Entery z różną treścią: oba punkty, we właściwej kolejności.
  await input.fill("drugi punkt");
  await input.press("Enter");
  await input.fill("trzeci punkt");
  await input.press("Enter");
  await expect(points).toHaveCount(3);
  await expect(points.nth(1)).toContainText("drugi punkt");
  await expect(points.nth(2)).toContainText("trzeci punkt");

  // Enter w trakcie składania znaków (IME) nie zapisuje.
  await input.fill("niedokończone");
  await input.evaluate((element) =>
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }),
    ),
  );
  await expect(points).toHaveCount(3);
  await input.fill("");

  // Inna czynność ma własną listę; po powrocie lista wraca.
  await stopwatch.getByLabel("Czynność").selectOption({ label: "Testowanie" });
  await expect(points).toHaveCount(0);
  await expect(box).toContainText("Notatka: Testowanie (0)");
  await stopwatch.getByLabel("Czynność").selectOption({ label: "Naprawa" });
  await expect(points).toHaveCount(3);

  // Wycofanie dopiero po potwierdzeniu.
  await box.getByRole("button", { name: "Wycofaj punkt: drugi punkt" }).click();
  await box.getByRole("button", { name: "Nie" }).click();
  await expect(points).toHaveCount(3);
  await box.getByRole("button", { name: "Wycofaj punkt: drugi punkt" }).click();
  await box.getByRole("button", { name: "Tak, wycofaj" }).click();
  await expect(points).toHaveCount(2);
  await expect(box).toContainText("Notatka: Naprawa (2)");

  // „Zakończ krok” podsuwa punkty jako edytowalną notatkę.
  await stopwatch.getByLabel("Technik").selectOption({ label: "Mateusz" });
  const step = stopwatch.getByRole("group", { name: "Naprawa", exact: true });
  await step.getByRole("button", { name: "Start" }).click();
  await step.getByRole("button", { name: "Zakończ krok" }).click();
  await expect(step.getByLabel("Notatka")).toHaveValue("• wymieniona pasta\n• trzeci punkt");
});

test("U4: błąd sieci zostawia tekst w polu, a ponowienie daje dokładnie jeden punkt", async ({
  page,
}) => {
  await newOrder(page, "Siec");
  const { input, points } = boxOf(page);
  await input.focus();

  await page.route("**/zlecenia/**", (route) => {
    if (route.request().method() === "POST") return route.abort();
    return route.continue();
  });
  await input.fill("nie dojdzie");
  await input.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Nie udało się zapisać" })).toBeVisible();
  await expect(input).toHaveValue("nie dojdzie");
  await expect(points).toHaveCount(0);

  await page.unroute("**/zlecenia/**");
  await input.press("Enter");
  await expect(points).toHaveCount(1);
  await expect(points).toContainText("nie dojdzie");
  await page.reload();
  await expect(points).toHaveCount(1);
});

test("U4: za długi szkic notatki pokazuje błąd i zachowuje pole", async ({ page }) => {
  await newOrder(page, "Dluga");
  const { stopwatch, input, points } = boxOf(page);

  // 14 punktów po 300 znaków to więcej niż 4000 znaków w szkicu.
  for (let index = 0; index < 14; index += 1) {
    await input.fill(`${index}`.padEnd(300, "x"));
    await input.press("Enter");
    await expect(points).toHaveCount(index + 1);
  }
  await stopwatch.getByLabel("Technik").selectOption({ label: "Mateusz" });
  const step = stopwatch.getByRole("group", { name: "Naprawa", exact: true });
  await step.getByRole("button", { name: "Start" }).click();
  await step.getByRole("button", { name: "Zakończ krok" }).click();
  const note = step.getByLabel("Notatka");
  await expect(note).toHaveValue(/^• 0x+/);
  await step.getByRole("button", { name: "Zapisz do dziennika" }).click();
  await expect(stopwatch.getByRole("alert")).toContainText("Maksymalnie 4000 znaków.");
  await expect(note).toHaveValue(/^• 0x+/);
  // Skrócenie pozwala zapisać.
  await note.fill("skrócone");
  await step.getByRole("button", { name: "Zapisz do dziennika" }).click();
  await expect(step.getByRole("button", { name: "Wznów" })).toBeVisible();
  await expect(note).toHaveCount(0);
});

test("U4: notatki w „Przebiegu”, filtr „Notatki”, a w zamkniętym zleceniu tylko do odczytu", async ({
  page,
}) => {
  const url = await newOrder(page, "Przebieg");
  const { box, input, points } = boxOf(page);
  await input.fill("pierwszy punkt");
  await input.press("Enter");
  await input.fill("do wycofania");
  await input.press("Enter");
  await expect(points).toHaveCount(2);
  await box.getByRole("button", { name: "Wycofaj punkt: do wycofania" }).click();
  await box.getByRole("button", { name: "Tak, wycofaj" }).click();
  await expect(points).toHaveCount(1);

  await page
    .getByRole("navigation", { name: "Filtr przebiegu" })
    .getByRole("link", { name: "Notatki" })
    .click();
  await expect(page).toHaveURL(/filtr=notatki/);
  const feed = page.getByRole("region", { name: "Przebieg" });
  await expect(feed).toContainText("Notatka: Naprawa");
  await expect(feed).toContainText("• pierwszy punkt");
  await expect(feed).toContainText("Wycofano punkt notatki: Naprawa");
  await expect(feed).toContainText("do wycofania");

  const dialog = await confirmStatus(page, "Anuluj zlecenie", "klient zrezygnował");
  await expect(dialog).toBeHidden();
  await page.goto(`${url}?filtr=notatki`);
  await expect(page.getByRole("region", { name: "Przebieg" })).toContainText("• pierwszy punkt");
  await expect(page.getByRole("region", { name: "Stoper" })).toHaveCount(0);
  await expect(page.getByLabel("Dodaj punkt do notatki")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Wycofaj punkt/ })).toHaveCount(0);
});

async function addPoints(page: Page, activity: string, bodies: string[]) {
  const { stopwatch, input, points } = boxOf(page);
  await stopwatch.getByLabel("Czynność").selectOption({ label: activity });
  await expect(points).toHaveCount(0);
  for (const [index, body] of bodies.entries()) {
    await input.fill(body);
    await input.press("Enter");
    await expect(points).toHaveCount(index + 1);
  }
  // Kolejka wysyła punkty po kolei: do zapisu w bazie liczą się dopiero te bez „(zapisywanie…)”.
  await expect(stopwatch).not.toContainText("zapisywanie");
}

async function openReturn(page: Page) {
  await confirmStatus(page, "Anuluj zlecenie", "klient zrezygnował");
  await openForm(page, "Zwróć sprzęt", "Zwrot sprzętu");
  const release = page.getByRole("region", { name: "Zwrot sprzętu" });
  await release.getByLabel("Kto wydał").selectOption({ label: "Wiktor" });
  await release.getByLabel("Powód zwrotu (zobaczy go klient)").fill("Rezygnacja klienta");
  return release;
}

test("U4: do zwrotu trafia tylko zaznaczona notatka, a nowa wersja pamięta wybór", async ({
  page,
}) => {
  const url = await newOrder(page, "Wydruk");
  await addPoints(page, "Naprawa", ["pasta wymieniona", "zasilanie sprawdzone"]);
  await addPoints(page, "Testowanie", ["burn-in godzinę"]);

  const release = await openReturn(page);
  const preview = release.getByRole("group", { name: "Notatki na wydruku" });
  await expect(preview).toContainText("Nie wybrano żadnej notatki.");
  await expect(release.getByLabel("Notatka: Testowanie (1)")).not.toBeChecked();
  await release.getByLabel("Notatka: Naprawa (2)").check();
  await expect(preview).toContainText("pasta wymieniona");
  await expect(preview).not.toContainText("burn-in godzinę");
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await page.getByRole("link", { name: "Drukuj dokument wydania" }).click();

  const sheet = page.getByRole("article");
  await expect(sheet).toContainText("Notatki serwisu");
  await expect(sheet).toContainText("• pasta wymieniona");
  await expect(sheet).toContainText("• zasilanie sprawdzone");
  await expect(sheet).not.toContainText("burn-in godzinę");
  await expect(sheet).not.toContainText("Mateusz");

  // Nowa wersja zaczyna od zapisanego wyboru.
  await page.goto(`${url}?zakladka=dokumenty`);
  await expect(page.getByLabel("Notatka: Naprawa (2)")).toBeChecked();
  await expect(page.getByLabel("Notatka: Testowanie (1)")).not.toBeChecked();
  await page.getByLabel("Notatka: Testowanie (1)").check();
  await page.getByRole("button", { name: "Wystaw nową wersję wydania" }).click();
  await page
    .getByRole("group", { name: "Dokumenty" })
    .getByRole("link", { name: /wydania.*wersja 2/i })
    .click();
  await expect(page.getByRole("article")).toContainText("• burn-in godzinę");
});

test("U4: bez zaznaczenia notatki nie ma na wydruku, a długa notatka zajmuje kolejne strony", async ({
  page,
}, testInfo) => {
  const url = await newOrder(page, "Dlugi");
  const bodies = Array.from({ length: 40 }, (_, index) =>
    `P${String(index + 1).padStart(2, "0")} `.padEnd(300, "x"),
  );
  await addPoints(page, "Naprawa", bodies);

  const release = await openReturn(page);
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await page.getByRole("link", { name: "Drukuj dokument wydania" }).click();
  await expect(page.getByRole("article")).not.toContainText("Notatki serwisu");
  await expect(page.getByRole("article")).not.toContainText("P01 ");

  // Wybór w nowej wersji: wszystkie 40 punktów, na kilku stronach.
  await page.goto(`${url}?zakladka=dokumenty`);
  await page.getByLabel("Notatka: Naprawa (40)").check();
  await page.getByRole("button", { name: "Wystaw nową wersję wydania" }).click();
  await page
    .getByRole("group", { name: "Dokumenty" })
    .getByRole("link", { name: /wydania.*wersja 2/i })
    .click();
  const sheet = page.getByRole("article");
  await expect(sheet).toContainText("P01 ");
  await expect(sheet).toContainText("P40 ");

  await page.emulateMedia({ media: "print" });
  const pdf = (
    await page.pdf({ preferCSSPageSize: true, path: testInfo.outputPath("notatki.pdf") })
  ).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)!.length).toBeGreaterThanOrEqual(2);
});

import { expect, test, type Page } from "@playwright/test";
import { changeStatus, openForm } from "./helpers";
import {
  chooseType,
  fillOrder,
  goToStep,
  newClient,
  nextStep,
  saveOrder,
  unique,
} from "./order-form";

async function newOrder(page: Page) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Wydanie${id}`, phone: `8${id}` });
  await goToStep(page, "Urządzenie");
  await page.getByLabel("zasilacz", { exact: true }).check();
  await goToStep(page, "Usterka i usługi");
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("diagnoza");
  await saveOrder(page);
  const number = (await page.getByTestId("order-number").textContent())!;
  return { id, number, url: new URL(page.url()).pathname };
}

async function toQualityCheck(page: Page) {
  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await changeStatus(page, "Rozpocznij diagnostykę", "W diagnostyce");
  await changeStatus(page, "Rozpocznij naprawę", "W realizacji");
  await changeStatus(page, "Przekaż do kontroli", "Kontrola jakości");
}

test("D20, T23, T25: samo imię wystarcza, wydruk przyjęcia nie zmienia się", async ({ page }) => {
  const name = `Imie${unique()}`;
  await page.goto("/zlecenia/nowe");
  await newClient(page);
  await page.getByLabel("Imię").fill(name);
  await nextStep(page, "Urządzenie");
  await chooseType(page, "gpu");
  await page.getByLabel("Co z danymi").selectOption("not_applicable");
  await nextStep(page, "Usterka i usługi");
  await page.getByLabel("Opis usterki").fill("artefakty");
  await page.getByLabel("Osoba przyjmująca").selectOption({ label: "Wiktor" });
  await page.getByRole("checkbox", { name: "Naprawa", exact: false }).first().check();
  await page
    .getByLabel(/Opis: /)
    .first()
    .fill("sprawdzić");
  await saveOrder(page);
  const orderUrl = new URL(page.url()).pathname;
  const number = (await page.getByTestId("order-number").textContent())!;

  await page.getByRole("link", { name: "Drukuj potwierdzenie przyjęcia" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Potwierdzenie przyjęcia");
  const sheet = page.getByRole("article");
  await expect(sheet).toContainText(number);
  await expect(sheet).toContainText(name);
  await expect(page.getByRole("button", { name: "Drukuj" })).toBeVisible();
  const documentUrl = page.url();

  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation")).toBeHidden();
  await expect(page.getByRole("button", { name: "Drukuj" })).toBeHidden();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  await page.emulateMedia({ media: "screen" });

  await page.goto(orderUrl);
  await page.getByRole("main").getByRole("link", { name }).click();
  await page.getByLabel("Imię").fill("Zmienione");
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await expect(page.getByRole("status")).toHaveText("Zapisano.");
  await page.goto(documentUrl);
  await expect(page.getByRole("article")).toContainText(name);
  await expect(page.getByRole("article")).not.toContainText("Zmienione");
});

test("T24: kontrola jakości, wydanie i dokument wydania", async ({ page }) => {
  const order = await newOrder(page);
  await toQualityCheck(page);

  await openForm(page, "Wykonaj kontrolę", "Kontrola jakości");
  const quality = page.getByRole("region", { name: "Kontrola jakości" });
  for (const label of [
    "Usterka sprawdzona",
    "Urządzenie przetestowane",
    "Akcesoria kompletne",
    "Polityka danych dotrzymana",
  ]) {
    await quality.getByLabel(label).check();
  }
  await quality.getByLabel("Kto sprawdził").selectOption({ label: "Mateusz" });
  await quality.getByLabel("Uwagi wewnętrzne").fill("SEKRET-KONTROLA");
  await quality.getByRole("button", { name: "Zapisz kontrolę" }).click();
  await expect(page.getByTestId("order-status")).toHaveText("Gotowe do odbioru");

  await openForm(page, "Wydaj sprzęt", "Wydanie sprzętu");
  const release = page.getByRole("region", { name: "Wydanie sprzętu" });
  await expect(release.getByLabel("Kto odebrał")).toHaveValue(`Wydanie${order.id}`);
  await release.getByLabel("Kto wydał").selectOption({ label: "Kuba" });
  await release.getByLabel("zasilacz").check();
  await release.getByLabel("Uwagi wewnętrzne").fill("SEKRET-WYDANIE");
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await expect(page.getByTestId("order-status")).toHaveText("Wydane klientowi");

  await page.getByRole("link", { name: "Drukuj dokument wydania" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Potwierdzenie wydania");
  await expect(page.getByRole("article")).toContainText(`Wydanie${order.id}`);
  await expect(page.getByRole("article")).toContainText("pozytywny");
  // Uwagi wewnętrzne z kontroli i wydania oraz autor kontroli nie trafiają na dokument klienta.
  await expect(page.getByRole("article")).not.toContainText("SEKRET");
  await expect(page.getByRole("article")).not.toContainText("Mateusz");

  await page.goto("/dokumenty");
  await expect(page.getByRole("main")).toContainText(order.number);
});

test("niezaliczona kontrola wraca do realizacji", async ({ page }) => {
  await newOrder(page);
  await toQualityCheck(page);
  await openForm(page, "Wykonaj kontrolę", "Kontrola jakości");
  const quality = page.getByRole("region", { name: "Kontrola jakości" });
  await quality.getByLabel("Kto sprawdził").selectOption({ label: "Mateusz" });
  await quality.getByRole("button", { name: "Zapisz kontrolę" }).click();
  await expect(page.getByTestId("order-status")).toHaveText("W realizacji");
});

test("T31: zwrot po anulowaniu znika z „Do zwrotu” i ma powód na dokumencie", async ({ page }) => {
  const order = await newOrder(page);
  await changeStatus(page, "Anuluj zlecenie", "Anulowane", "klient zrezygnował");
  await openForm(page, "Zwróć sprzęt", "Zwrot sprzętu");
  const release = page.getByRole("region", { name: "Zwrot sprzętu" });
  await release.getByLabel("Kto wydał").selectOption({ label: "Wiktor" });
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await expect(release.getByRole("alert")).toContainText("Podaj powód zwrotu dla klienta.");
  await release.getByLabel("Powód zwrotu (zobaczy go klient)").fill("Rezygnacja z naprawy");
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await page.getByRole("link", { name: "Drukuj dokument wydania" }).click();
  // D37: dokument ma powód dla klienta, a nie wewnętrzną notatkę statusu.
  await expect(page.getByRole("article")).toContainText("Rezygnacja z naprawy");
  await expect(page.getByRole("article")).not.toContainText("klient zrezygnował");
  await page.goto(`/zlecenia?widok=zwrot&q=${order.number}`);
  await expect(page.getByRole("main")).toContainText("Brak zleceń.");
});

test("bardzo długi opis przechodzi na kolejne strony i nic nie ginie", async ({
  page,
}, testInfo) => {
  const lines = Array.from(
    { length: 150 },
    (_, index) => `wiersz ${String(index + 1).padStart(3, "0")}`,
  );
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Dlugi${unique()}`, phone: `7${unique()}` });
  await page.getByLabel("Opis usterki").fill(lines.join("\n"));
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("diagnoza");
  await saveOrder(page);
  await page.getByRole("link", { name: "Drukuj potwierdzenie przyjęcia" }).click();
  const sheet = page.getByRole("article");
  await expect(sheet).toContainText(lines[0]);
  await expect(sheet).toContainText(lines.at(-1)!);

  await page.emulateMedia({ media: "print" });
  const path = testInfo.outputPath("dlugi-opis.pdf");
  const pdf = (await page.pdf({ preferCSSPageSize: true, path })).toString("latin1");
  const pages = pdf.match(/\/Type\s*\/Page\b/g)!.length;
  // 150 wierszy nie mieści się na jednej kartce A4, a nie powinno też rozsypać się na wiele.
  expect(pages).toBeGreaterThanOrEqual(2);
  expect(pages).toBeLessThanOrEqual(5);
});

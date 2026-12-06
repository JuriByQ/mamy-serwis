import { expect, test, type Page } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

async function newOrder(page: Page) {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Dziennik${id}`, phone: `7${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const number = await page.getByRole("heading", { level: 1 }).innerText();
  return { number, url: page.url().split("?")[0]! };
}

async function changeStatus(page: Page, label: string, note = "") {
  await page.getByLabel("Nowy status").selectOption({ label });
  await page.getByRole("region", { name: "Status" }).getByLabel("Notatka").fill(note);
  await page.getByRole("button", { name: "Zmień status" }).click();
  await expect(page.getByTestId("order-status")).toHaveText(label);
}

const form = (page: Page) => page.getByRole("region", { name: "Nowy wpis" });
const entries = (page: Page) => page.getByRole("region", { name: "Wpisy" }).getByRole("article");

async function addEntry(page: Page, activity: string, note: string, minutes = "") {
  await form(page).getByLabel("Pracownik").selectOption({ label: "Mateusz" });
  await form(page).getByLabel("Czynność").selectOption({ label: activity });
  await form(page).getByLabel("Notatka").fill(note);
  await form(page).getByLabel("Czas w minutach (opcjonalnie)").fill(minutes);
  await form(page).getByRole("button", { name: "Zapisz wpis" }).click();
  await expect(form(page).getByLabel("Notatka")).toHaveValue("");
}

test("T21, T22, D24: dziennik, korekta i wybór treści wydruku", async ({ page }) => {
  const order = await newOrder(page);
  for (const label of ["Oczekuje na diagnostykę", "W diagnostyce"]) {
    await changeStatus(page, label);
  }
  await page.goto(`${order.url}?zakladka=diagnostyka`);
  const report = page.getByRole("region", { name: "Nowy raport" });
  await report.getByLabel("Technik").selectOption({ label: "Mateusz" });
  await report.getByLabel("Wynik").selectOption({ label: "Możliwa naprawa" });
  await report.getByLabel("Ustalenia").fill("sucha pasta");
  await report.getByLabel("Rekomendacje").fill("czyścić co rok");
  await report.getByRole("button", { name: "Zapisz raport" }).click();
  await expect(report).toContainText("Raport zapisany.");

  await page.goto(order.url);
  await changeStatus(page, "W realizacji");
  await page.goto(`/zlecenia?status=in_progress&q=${encodeURIComponent(order.number)}`);
  await page.getByRole("main").getByRole("link", { name: order.number }).click();

  await form(page).getByRole("button", { name: "Zapisz wpis" }).click();
  await expect(form(page).getByRole("alert")).toContainText("Wpisz notatkę.");
  await addEntry(page, "Wymiana podzespołu", "stara pasta", "30");
  await addEntry(page, "Testowanie", "wewnętrzna uwaga", "120");
  await addEntry(page, "Inne", "tylko dla serwisu");

  const kind = form(page).getByLabel("Rodzaj wpisu");
  const option = kind.locator("option", { hasText: "Korekta: Wymiana podzespołu" });
  await kind.selectOption((await option.getAttribute("value"))!);
  await expect(form(page).getByLabel("Notatka")).toHaveValue("stara pasta");
  await form(page).getByLabel("Notatka").fill("nowa pasta");
  await form(page).getByRole("button", { name: "Zapisz wpis" }).click();
  await expect(entries(page)).toHaveCount(4);
  await expect(entries(page).first()).toContainText("Korekta wcześniejszego wpisu");
  await expect(entries(page).last()).toContainText("Poprawiony nowszym wpisem");

  await page.goto(order.url);
  await changeStatus(page, "Kontrola jakości");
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
  await quality.getByRole("button", { name: "Zapisz kontrolę" }).click();
  await expect(page.getByTestId("order-status")).toHaveText("Gotowe do odbioru");

  const release = page.getByRole("region", { name: "Wydanie sprzętu" });
  const part = release.getByRole("group", { name: /^Wymiana podzespołu/ });
  const testing = release.getByRole("group", { name: /^Testowanie/ });
  await expect(release.getByRole("group", { name: /^(Wymiana|Testowanie|Inne)/ })).toHaveCount(3);
  await expect(part.getByLabel("Notatka")).toBeDisabled();
  await expect(
    release.getByRole("group", { name: "Inne", exact: true }).getByLabel("Czas"),
  ).toBeDisabled();
  await part.getByLabel("Krok").check();
  await part.getByLabel("Notatka").check();
  await testing.getByLabel("Krok").check();
  await testing.getByLabel("Czas").check();
  await release.getByLabel("Ustalenia").check();
  await release.getByLabel("Kto wydał").selectOption({ label: "Kuba" });
  await release.getByRole("button", { name: "Wydaj sprzęt" }).click();
  await expect(page.getByTestId("order-status")).toHaveText("Wydane klientowi");

  await page.getByRole("link", { name: "Drukuj potwierdzenie wydania" }).click();
  const sheet = page.getByRole("article");
  await expect(sheet).toContainText("nowa pasta");
  await expect(sheet).toContainText("Czas: 2 godz.");
  await expect(sheet).toContainText("sucha pasta");
  for (const hidden of ["wewnętrzna uwaga", "tylko dla serwisu", "czyścić co rok", "30 min"]) {
    await expect(sheet).not.toContainText(hidden);
  }
  const first = page.url();

  await page.goto(`${order.url}?zakladka=dokumenty`);
  const again = page.getByRole("group", { name: /^Testowanie/ });
  await expect(again.getByLabel("Krok")).toBeChecked();
  await again.getByLabel("Notatka").check();
  await page.getByRole("button", { name: "Wystaw nową wersję wydania" }).click();
  await page.getByRole("link", { name: /wydania.*wersja 2/i }).click();
  await expect(page.getByRole("article")).toContainText("wewnętrzna uwaga");
  await page.goto(first);
  await expect(page.getByRole("article")).not.toContainText("wewnętrzna uwaga");

  await page.goto(`${order.url}?zakladka=dziennik`);
  await expect(page.getByRole("main")).toContainText("Zlecenie jest zamknięte");
});

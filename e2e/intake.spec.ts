import { expect, test, type Page } from "@playwright/test";
import {
  fillOrder,
  findClient,
  goToStep,
  newClient,
  nextStep,
  saveOrder,
  unique,
} from "./order-form";

test.beforeEach(async ({ page }) => {
  await page.goto("/zlecenia/nowe");
});

test("pola i checklista zależą od typu urządzenia", async ({ page }) => {
  await goToStep(page, "Urządzenie");
  await page.getByLabel("Typ urządzenia").selectOption("laptop");
  await expect(page.getByLabel("System operacyjny")).toBeVisible();
  await expect(page.getByLabel("uszkodzone zawiasy")).toBeVisible();
  await expect(page.getByLabel("Składanie komputera", { exact: true })).toHaveCount(0);

  await page.getByLabel("Typ urządzenia").selectOption("gpu");
  await expect(page.getByLabel("System operacyjny")).toHaveCount(0);
  await expect(page.getByLabel("wygięty śledź")).toBeVisible();

  await page.getByLabel("Typ urządzenia").selectOption("smartphone");
  await expect(page.getByLabel("Numer seryjny lub IMEI")).toBeVisible();
});

test("składanie komputera: lista części z sumą", async ({ page }) => {
  await goToStep(page, "Urządzenie");
  await page.getByLabel("Typ urządzenia").selectOption("desktop");
  await page.getByLabel("Co z danymi").selectOption("not_applicable");
  await goToStep(page, "Usterka i usługi");
  await page.getByLabel("Składanie komputera", { exact: true }).check();
  await page.getByLabel("Opis: Składanie komputera").fill("komputer do gier");

  await page.getByRole("button", { name: "Dodaj część" }).click();
  const first = page.getByRole("group", { name: "Część 1" });
  await first.getByLabel("Nazwa i model").fill("DDR5 16 GB");
  await first.getByLabel("Ilość").fill("2");
  await first.getByLabel("Cena za sztukę (zł)").fill("249,99");
  await page.getByRole("button", { name: "Dodaj część" }).click();
  const second = page.getByRole("group", { name: "Część 2" });
  await second.getByLabel("Nazwa i model").fill("Obudowa");
  await second.getByLabel("Cena za sztukę (zł)").fill("1 000");
  await second.getByLabel("Dostarcza").selectOption("client");
  await expect(page.getByTestId("parts-total")).toHaveText(/1\s?499,98\s?zł/);

  await page.getByRole("button", { name: "Usuń część 1" }).click();
  await expect(page.getByTestId("parts-total")).toHaveText(/1\s?000,00\s?zł/);
  await expect(
    page.getByRole("group", { name: "Część 1" }).getByLabel("Nazwa i model"),
  ).toHaveValue("Obudowa");
});

test("błędy są pokazane, a formularz zostaje wypełniony", async ({ page }) => {
  await goToStep(page, "Urządzenie");
  await page.getByLabel("Typ urządzenia").selectOption("laptop");
  await page.getByLabel("Producent").fill("Lenovo");
  await goToStep(page, "Usterka i usługi");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("Wybierz, co z danymi.");
  await expect(alert).toContainText("Wybierz co najmniej jedną usługę.");
  await expect(alert).toContainText("Wybierz klienta albo dodaj nowego.");
  await expect(alert).toContainText("Wybierz osobę przyjmującą.");
  await expect(alert).toContainText("Opisz zgłoszoną usterkę.");
  await goToStep(page, "Urządzenie");
  await expect(page.getByLabel("Producent")).toHaveValue("Lenovo");
});

test("dezaktywowana usługa znika z formularza", async ({ page }) => {
  await page.goto("/ustawienia");
  const row = page
    .getByRole("list", { name: "Usługi" })
    .getByRole("listitem")
    .filter({ hasText: "Odzyskiwanie danych" });
  await row.getByRole("button", { name: "Dezaktywuj" }).click();
  await expect(row).toContainText("nieaktywna");
  try {
    await page.goto("/zlecenia/nowe");
    await goToStep(page, "Urządzenie");
    await page.getByLabel("Typ urządzenia").selectOption("laptop");
    await goToStep(page, "Usterka i usługi");
    await expect(page.getByLabel("Naprawa", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Odzyskiwanie danych", { exact: true })).toHaveCount(0);
  } finally {
    await page.goto("/ustawienia");
    await row.getByRole("button", { name: "Aktywuj" }).click();
    await expect(row.getByRole("button", { name: "Dezaktywuj" })).toBeVisible();
  }
});

const title = (page: Page, name: string) =>
  page.getByRole("heading", { level: 2, name, exact: true });
const current = (page: Page) =>
  page.getByRole("navigation", { name: "Kroki przyjęcia" }).locator('[aria-current="step"]');
const clientWithName = async (page: Page) => {
  const id = unique();
  await newClient(page);
  await page.getByLabel("Nazwisko").fill(`Krok${id}`);
  return `Krok${id}`;
};

test("kroki zachowują dane przy cofaniu i skakaniu", async ({ page }) => {
  const lastName = await clientWithName(page);
  await expect(current(page)).toHaveText("Klient");
  await nextStep(page, "Urządzenie");
  await expect(title(page, "Urządzenie")).toBeFocused();
  await page.getByLabel("Typ urządzenia").selectOption("laptop");
  await page.getByLabel("Model").fill("T480");
  await nextStep(page, "Usterka i usługi");
  await page.getByLabel("Opis usterki").fill("nie ładuje");
  await goToStep(page, "Klient");
  await expect(page.getByLabel("Nazwisko")).toHaveValue(lastName);
  await goToStep(page, "Usterka i usługi");
  await expect(page.getByLabel("Opis usterki")).toHaveValue("nie ładuje");
  await page.getByRole("button", { name: "Wstecz", exact: true }).click();
  await expect(page.getByLabel("Model")).toHaveValue("T480");
});

test("Enter przechodzi dalej, a w polu wielowierszowym robi nowy wiersz", async ({ page }) => {
  await clientWithName(page);
  await page.getByLabel("Nazwisko").press("Enter");
  await expect(title(page, "Urządzenie")).toBeVisible();
  await goToStep(page, "Usterka i usługi");
  const fault = page.getByLabel("Opis usterki");
  await fault.fill("a");
  await fault.press("Enter");
  await fault.pressSequentially("b");
  await expect(fault).toHaveValue("a\nb");
  await expect(current(page)).toHaveText("Usterka i usługi");
});

test("„Wstecz” przeglądarki cofa o krok i nie opuszcza przyjęcia", async ({ page }) => {
  await clientWithName(page);
  await nextStep(page, "Urządzenie");
  await page.getByLabel("Typ urządzenia").selectOption("laptop");
  await page.getByLabel("Model").fill("T480");
  await nextStep(page, "Usterka i usługi");
  await page.goBack();
  await expect(title(page, "Urządzenie")).toBeVisible();
  await expect(page.getByLabel("Model")).toHaveValue("T480");
  await expect(page).toHaveURL(/\/zlecenia\/nowe$/);
});

test("błąd prowadzi do właściwego kroku", async ({ page }) => {
  await clientWithName(page);
  await goToStep(page, "Usterka i usługi");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(title(page, "Urządzenie")).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("urządzenia");
});

test("po powrocie z podsumowania nie da się zapisać starej wersji", async ({ page }) => {
  await fillOrder(page, { type: "laptop", lastName: `Wersja${unique()}`, phone: `6${unique()}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  const save = page.getByRole("button", { name: "Zapisz zlecenie" });
  const summary = page.getByRole("region", { name: "Podsumowanie przed zapisem" });
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(summary).toContainText("nie włącza się");
  await page.goBack();
  await expect(title(page, "Usterka i usługi")).toBeVisible();
  await expect(save).toHaveCount(0);
  await page.goForward();
  await expect(save).toHaveCount(0);

  await page.getByLabel("Opis usterki").fill("jednak ekran");
  await page
    .getByRole("navigation", { name: "Kroki przyjęcia" })
    .getByRole("button", { name: "Podsumowanie", exact: true })
    .click();
  await expect(summary).toContainText("jednak ekran");
  await page.getByRole("button", { name: "Wróć do edycji" }).click();
  await expect(title(page, "Usterka i usługi")).toBeVisible();
  await expect(save).toHaveCount(0);
});

test("klient: wyszukiwanie w trakcie pisania, karta z liczbą zleceń i wybór", async ({ page }) => {
  const id = unique();
  const lastName = `Karta${id}`;
  await fillOrder(page, { type: "laptop", lastName, phone: `5${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);

  await page.goto("/zlecenia/nowe");
  await findClient(page, lastName);
  const card = page.getByRole("radio", { name: new RegExp(lastName) });
  await expect(card).toBeVisible();
  await expect(page.getByText("zleceń: 1")).toBeVisible();
  await card.check();
  await expect(page.getByText("Wybrany", { exact: true })).toBeVisible();
  await nextStep(page, "Urządzenie");
  await goToStep(page, "Klient");
  await expect(card).toBeChecked();
});

test("Enter w wyszukiwarce klienta szuka i nie zmienia kroku", async ({ page }) => {
  await findClient(page, "nikt-takiego-nie-istnieje");
  await page.getByLabel("Telefon, nazwisko lub e-mail").press("Enter");
  await expect(page.getByText("Nikogo nie znaleziono.")).toBeVisible();
  await expect(current(page)).toHaveText("Klient");
});

test("nowy klient ze znanym numerem: ostrzeżenie na kroku „Klient”", async ({ page }) => {
  const phone = `3${unique()}`;
  await fillOrder(page, { type: "gpu", lastName: "Pierwszy", phone });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("a");
  await saveOrder(page);

  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "gpu", lastName: "Drugi", phone });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("b");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(title(page, "Klient")).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Ten numer jest już w bazie",
  );
  await page.getByRole("button", { name: /Wybierz: .*Pierwszy/ }).click();
  await expect(page.getByRole("radio", { name: /Pierwszy/ })).toBeChecked();
});

test("szybkie pisanie: wynik starszego zapytania nie nadpisuje nowszego", async ({ page }) => {
  const input = page.getByLabel("Telefon, nazwisko lub e-mail");
  await input.pressSequentially("a", { delay: 0 });
  await input.pressSequentially("zzzzqqqq-brak", { delay: 20 });
  await expect(page.getByText("Nikogo nie znaleziono.")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
});

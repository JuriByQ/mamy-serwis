import { expect, test, type Page } from "@playwright/test";
import {
  chooseType,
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
  await chooseType(page, "laptop");
  await expect(page.getByLabel("System operacyjny")).toBeVisible();
  await expect(page.getByLabel("uszkodzone zawiasy")).toBeVisible();
  await expect(page.getByLabel("Składanie komputera", { exact: true })).toHaveCount(0);

  await chooseType(page, "gpu");
  await expect(page.getByLabel("System operacyjny")).toHaveCount(0);
  await expect(page.getByLabel("wygięty śledź")).toBeVisible();

  await chooseType(page, "smartphone");
  await expect(page.getByLabel("Numer seryjny lub IMEI")).toBeVisible();
});

test("składanie komputera: lista części z sumą", async ({ page }) => {
  await goToStep(page, "Urządzenie");
  await chooseType(page, "desktop");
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
  await chooseType(page, "laptop");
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
    await chooseType(page, "laptop");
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
  await expect(current(page)).toHaveText(/^\d\. Klient$/);
  await nextStep(page, "Urządzenie");
  await expect(title(page, "Urządzenie")).toBeFocused();
  await chooseType(page, "laptop");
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
  await expect(current(page)).toHaveText(/^\d\. Usterka i usługi$/);
});

test("„Wstecz” przeglądarki cofa o krok i nie opuszcza przyjęcia", async ({ page }) => {
  await clientWithName(page);
  await nextStep(page, "Urządzenie");
  await chooseType(page, "laptop");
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
  await expect(current(page)).toHaveText(/^\d\. Klient$/);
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

test("typy urządzeń to przełączniki, a rzadsze pola są pod „Więcej”", async ({ page }) => {
  await goToStep(page, "Urządzenie");
  const types = page.getByRole("radiogroup", { name: "Typ urządzenia" });
  await expect(types.getByRole("radio")).toHaveCount(4);
  await chooseType(page, "smartphone");
  await expect(page.getByLabel("Numer seryjny lub IMEI")).toBeVisible();
  const more = page.getByRole("group", { name: "Więcej" });
  await expect(more.getByLabel("Czy ma blokadę dostępu?")).toBeHidden();
  await more.locator("summary").click();
  await expect(more.getByLabel("Czy ma blokadę dostępu?")).toBeVisible();
  await expect(more).toContainText("Nie wpisuj tu haseł");
  await chooseType(page, "gpu");
  await expect(page.getByLabel("pęknięty ekran")).toHaveCount(0);
  await expect(page.getByLabel("wygięty śledź")).toBeVisible();
});

test("błąd w polu spod „Więcej” otwiera tę sekcję", async ({ page }) => {
  await clientWithName(page);
  await nextStep(page, "Urządzenie");
  await chooseType(page, "laptop");
  await page.getByLabel("Co z danymi").selectOption("preserve");
  const more = page.getByRole("group", { name: "Więcej" });
  await more.locator("summary").click();
  // Przeglądarka nie pozwala przekroczyć limitu, więc zdejmujemy go na potrzeby testu serwera.
  await page.getByLabel("Stan wizualny").evaluate((input) => input.removeAttribute("maxlength"));
  await page.getByLabel("Stan wizualny").fill("x".repeat(1001));
  await more.locator("summary").click();
  await expect(page.getByLabel("Stan wizualny")).toBeHidden();
  await goToStep(page, "Usterka i usługi");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(title(page, "Urządzenie")).toBeVisible();
  await expect(page.getByLabel("Stan wizualny")).toBeVisible();
});

test("składanie komputera, potem laptop: zapis bez tej usługi i bez części", async ({ page }) => {
  const id = unique();
  await newClient(page);
  await page.getByLabel("Nazwisko").fill(`Zmiana${id}`);
  await page.getByLabel("Telefon", { exact: true }).fill(`2${id}`);
  await nextStep(page, "Urządzenie");
  await chooseType(page, "desktop");
  await page.getByLabel("Co z danymi").selectOption("not_applicable");
  await nextStep(page, "Usterka i usługi");
  await page.getByLabel("Składanie komputera", { exact: true }).check();
  await page.getByLabel("Opis: Składanie komputera").fill("komputer");
  await page.getByRole("button", { name: "Dodaj część" }).click();
  await page.getByLabel("Nazwa i model").fill("DDR5");
  await goToStep(page, "Urządzenie");
  await chooseType(page, "laptop");
  await goToStep(page, "Usterka i usługi");
  await expect(page.getByLabel("Składanie komputera", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Lista części" })).toHaveCount(0);
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await page.getByLabel("Opis usterki").fill("nie działa");
  await page.getByLabel("Osoba przyjmująca").selectOption({ label: "Wiktor" });
  await saveOrder(page);
  const main = page.getByRole("main");
  await expect(main).not.toContainText("Składanie komputera");
  await expect(main).not.toContainText("DDR5");
});

test("przyjęcie samą klawiaturą: spacja zaznacza przełączniki", async ({ page }) => {
  await goToStep(page, "Urządzenie");
  await page.getByRole("radio", { name: "Laptop", exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: "Laptop", exact: true })).toBeChecked();
  const damage = page.getByLabel("rysy");
  await damage.focus();
  await page.keyboard.press("Space");
  await expect(damage).toBeChecked();
});

test("każdy typ urządzenia zapisuje się z uszkodzeniem, akcesorium i polem spod „Więcej”", async ({
  page,
}) => {
  const id = unique();
  await fillOrder(page, { type: "laptop", lastName: `Pelne${id}`, phone: `1${id}` });
  await goToStep(page, "Urządzenie");
  await page.getByLabel("Producent").fill("Dell");
  await page.getByLabel("rysy").check();
  await page.getByLabel("zasilacz", { exact: true }).check();
  await page.getByRole("group", { name: "Więcej" }).locator("summary").click();
  await page.getByLabel("Stan wizualny").fill("wytarta obudowa");
  await goToStep(page, "Usterka i usługi");
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);
  const device = page.getByRole("group", { name: "Urządzenie i akcesoria" });
  await device.locator("summary").click();
  for (const text of ["Dell", "rysy", "zasilacz", "wytarta obudowa"]) {
    await expect(device).toContainText(text);
  }
});

test("telefon: każdy krok mieści się w szerokości, a „Dalej” nie jest zasłonięte", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  await newClient(page);
  await page.getByLabel("Nazwisko").fill("Telefon");
  expect(await width()).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "Dalej", exact: true }).click();
  await expect(title(page, "Urządzenie")).toBeVisible();
  await chooseType(page, "desktop");
  expect(await width()).toBeLessThanOrEqual(375);
  // Kliknięcie sprawdza, czy przycisk nie leży pod dolnym menu.
  await page.getByRole("button", { name: "Dalej", exact: true }).click();
  await expect(title(page, "Usterka i usługi")).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(375);
});

test("po zapisie: komunikat, odnośnik do wydruku i jedno zlecenie przy dwukliku", async ({
  page,
}) => {
  const id = unique();
  await fillOrder(page, { type: "gpu", lastName: `Zapis${id}`, phone: `9${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await page.getByRole("button", { name: "Zapisz zlecenie" }).dblclick();
  await expect(page.getByRole("status")).toHaveText("Zlecenie zapisane.");
  // Potwierdzenie przyjęcia wystawia się przy zapisie, więc od razu można je wydrukować.
  await page.getByRole("link", { name: "Drukuj potwierdzenie przyjęcia" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Potwierdzenie przyjęcia");
  await page.goto(`/zlecenia?widok=wszystkie&q=Zapis${id}`);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
});

test("podsumowanie otrzymuje fokus, a kliknięcie w trakcie sprawdzania unieważnia je", async ({
  page,
}) => {
  const id = unique();
  await fillOrder(page, { type: "desktop", lastName: `Fokus${id}`, phone: `8${id}` });
  await goToStep(page, "Urządzenie");
  await page.getByLabel("Co z danymi").selectOption("not_applicable");
  await goToStep(page, "Usterka i usługi");
  await page.getByLabel("Składanie komputera", { exact: true }).check();
  await page.getByLabel("Opis: Składanie komputera").fill("x");
  const summary = page.getByRole("region", { name: "Podsumowanie przed zapisem" });

  // Wolne sprawdzenie: w jego trakcie zmieniamy listę części, więc stare podsumowanie nie może się pokazać.
  await page.route("**/zlecenia/nowe", async (route) => {
    if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await page.getByRole("button", { name: "Dodaj część" }).click();
  await page.waitForTimeout(2500);
  await expect(summary).toHaveCount(0);
  await expect(title(page, "Usterka i usługi")).toBeVisible();
  await page.unroute("**/zlecenia/nowe");

  await page.getByRole("button", { name: "Usuń część 1" }).click();
  await page.getByRole("button", { name: "Przejdź do podsumowania" }).click();
  await expect(summary).toBeVisible();
  await expect(page.getByRole("heading", { name: "Podsumowanie przed zapisem" })).toBeFocused();
});

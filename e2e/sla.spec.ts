import { expect, test } from "@playwright/test";
import { changeStatus } from "./helpers";
import { fillOrder, saveOrder, unique } from "./order-form";

test("E5: pauza SLA w znaczniku, w Czasach i w Przebiegu", async ({ page }) => {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Sla${id}`, phone: `5${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);

  const badge = page.getByTestId("order-sla");
  await expect(badge).toContainText("SLA:");
  await changeStatus(page, "Przekaż do diagnostyki", "Oczekuje na diagnostykę");
  await changeStatus(page, "Rozpocznij diagnostykę", "W diagnostyce");
  await changeStatus(
    page,
    "Czekam na decyzję klienta",
    "Oczekuje na decyzję klienta",
    "dzwonimy z wyceną",
  );
  await expect(badge).toHaveText("SLA wstrzymane: czeka na klienta");

  // Trzy czasy są osobno, bez limitu nie ma przekroczenia.
  const times = page.locator("details#czasy");
  await times.locator("summary").click();
  for (const label of ["Czas kalendarzowy", "Czas pracy", "Czas SLA", "Wstrzymane", "Limit SLA"]) {
    await expect(times).toContainText(label);
  }
  await expect(page.getByTestId("order-sla")).not.toContainText("przekroczone");

  await changeStatus(page, "Klient się zgodził: napraw", "W realizacji");
  await expect(badge).toContainText("SLA:");
  await expect(badge).not.toContainText("wstrzymane");

  const feed = page.getByRole("main");
  await expect(feed).toContainText("SLA wstrzymane: czeka na klienta");
  await expect(feed).toContainText("SLA wznowione");
});

test("E5: admin ustawia i czyści limit SLA w Ustawieniach", async ({ page }) => {
  await page.goto("/ustawienia");
  await expect(page.getByRole("heading", { name: "Limity SLA" })).toBeVisible();
  const form = page.getByRole("form", { name: "Limit SLA: Pilny" });
  const input = form.getByLabel("Pilny (godziny)");
  await input.fill("48");
  await form.getByRole("button", { name: "Zapisz limit" }).click();
  await expect(form.getByRole("status")).toContainText("Limit zapisany.");
  await page.reload();
  await expect(
    page.getByRole("form", { name: "Limit SLA: Pilny" }).getByLabel("Pilny (godziny)"),
  ).toHaveValue("48");

  // Puste pole czyści limit (stan wyjściowy bazy: brak limitów).
  const again = page.getByRole("form", { name: "Limit SLA: Pilny" });
  await again.getByLabel("Pilny (godziny)").fill("");
  await again.getByRole("button", { name: "Zapisz limit" }).click();
  await expect(again.getByRole("status")).toContainText("Limit zapisany.");
  await page.reload();
  await expect(
    page.getByRole("form", { name: "Limit SLA: Pilny" }).getByLabel("Pilny (godziny)"),
  ).toHaveValue("");
});

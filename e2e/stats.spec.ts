import { expect, test } from "@playwright/test";
import { fillOrder, saveOrder, unique } from "./order-form";

test("E8: statystyki z Dziś, trzy czasy osobno i wybór okresu", async ({ page }) => {
  const id = unique();
  await page.goto("/zlecenia/nowe");
  await fillOrder(page, { type: "laptop", lastName: `Stat${id}`, phone: `4${id}` });
  await page.getByLabel("Naprawa", { exact: true }).check();
  await page.getByLabel("Opis: Naprawa").fill("x");
  await saveOrder(page);

  await page.goto("/");
  await page.getByRole("link", { name: "Statystyki", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Statystyki" })).toBeVisible();

  // Domyślnie 30 dni; świeże zlecenie jest w SLA i w nakładzie, ale w osobnych tabelach.
  const period = page.getByRole("navigation", { name: "Okres statystyk" });
  await expect(period.getByRole("link", { name: "30 dni" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  const sla = page.getByRole("table", { name: "Czas SLA według priorytetu" });
  await expect(sla.getByRole("row", { name: /Normalny/ })).toBeVisible();
  await expect(page.getByTestId("stats-sla-total")).toContainText("Razem przyjętych:");
  await expect(page.getByRole("table", { name: "Średni nakład według priorytetu" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Technicy" })).toBeVisible();

  await period.getByRole("link", { name: "7 dni" }).click();
  await expect(page).toHaveURL(/okres=7/);
  await expect(period.getByRole("link", { name: "7 dni" })).toHaveAttribute("aria-current", "true");
  // Nieznany okres wraca do domyślnego zamiast psuć stronę.
  await page.goto("/zlecenia/statystyki?okres=abc");
  await expect(period.getByRole("link", { name: "30 dni" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

type User = { email: string; password: string };

export const users = (): { admin: User; noRole: User; fakeAdmin: User } =>
  JSON.parse(readFileSync("tests/fixtures/local-users.local.json", "utf8"));

export const ADMIN_STATE = "test-results/.auth/admin.json";

export async function signIn(page: Page, user: User) {
  await page.goto("/logowanie");
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Hasło").fill(user.password);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
}

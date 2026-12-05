import { expect, test as setup } from "@playwright/test";
import { ADMIN_STATE, signIn, users } from "./helpers";

setup("T01: administrator loguje się", async ({ page }) => {
  await signIn(page, users().admin);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: ADMIN_STATE });
});

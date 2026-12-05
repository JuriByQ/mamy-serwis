import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: `http://localhost:${PORT}`, locale: "pl-PL", timezoneId: "Europe/Warsaw" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Testy chodzą po buildzie produkcyjnym: najpierw `npm run build`.
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});

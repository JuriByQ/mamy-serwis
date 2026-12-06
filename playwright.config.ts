import { defineConfig, devices } from "@playwright/test";
import { ADMIN_STATE } from "./e2e/helpers";

const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: `http://localhost:${PORT}`, locale: "pl-PL", timezoneId: "Europe/Warsaw" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "auth", testMatch: /(auth|roles)\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
    {
      name: "app",
      testMatch:
        /(layout|customers|employees|intake|orders|orders-views|order-screen|workflow|documents|diagnostics|work-logs|timer|sessions|stats|history|notes|messages|templates|deletion|anonymization|sla)\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: ADMIN_STATE },
    },
  ],
  // Testy chodzą po buildzie produkcyjnym: najpierw `npm run build`.
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Wymaga działającego lokalnego Supabase: `supabase start`, potem `npm run db:test-users`.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/integration/**/*.test.ts"] },
});

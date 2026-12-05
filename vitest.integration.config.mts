import { defineConfig } from "vitest/config";

// Wymaga działającego lokalnego Supabase: `supabase start`, potem `npm run db:test-users`.
export default defineConfig({
  test: { include: ["tests/integration/**/*.test.ts"] },
});

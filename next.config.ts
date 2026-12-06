import path from "node:path";
import type { NextConfig } from "next";

// Ekrany połączone w „Zlecenia” (U1). Parametry zapytania przechodzą same.
const MOVED = [
  ["/zlecenia/nieprzypisane", "/zlecenia?widok=nieprzypisane"],
  ["/kolejki", "/zlecenia?tryb=technicy"],
  ["/diagnostyka", "/zlecenia?widok=diagnostyka"],
  ["/dziennik", "/zlecenia?tryb=aktywnosc&typ=prace"],
  ["/dokumenty", "/zlecenia?tryb=aktywnosc&typ=dokumenty"],
] as const;

const nextConfig: NextConfig = {
  redirects: async () =>
    MOVED.map(([source, destination]) => ({ source, destination, permanent: false })),
  turbopack: {
    root: path.resolve(__dirname),
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;

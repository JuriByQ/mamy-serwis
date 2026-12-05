// Po `npm run build`: w plikach wysyłanych do przeglądarki nie może być klucza serwisowego.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
const forbidden = [/sb_secret_/, /service_role/, /SERVICE_ROLE/, /SUPABASE_SECRET/];

const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
if (files.length === 0) throw new Error(`Brak plików w ${root}. Najpierw npm run build.`);

const found = files.flatMap((file) => {
  const text = readFileSync(file, "utf8");
  return forbidden.filter((pattern) => pattern.test(text)).map((pattern) => `${file}: ${pattern}`);
});
if (found.length > 0) {
  console.error(found.join("\n"));
  process.exit(1);
}
console.log(`Paczka przeglądarki bez kluczy serwisowych (${files.length} plików).`);

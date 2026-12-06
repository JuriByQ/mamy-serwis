// Przygotowuje WYŁĄCZNIE lokalne środowisko: .env.local i konta testowe.
// Klucz serwisowy jest czytany z `supabase status` i nigdzie nie zapisywany.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const status = Object.fromEntries(
  execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8", stdio: "pipe" })
    .split("\n")
    .map((line) => /^([A-Z0-9_]+)="?(.*?)"?$/.exec(line))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]),
);

const host = new URL(status.API_URL).hostname;
if (!["127.0.0.1", "localhost"].includes(host)) {
  throw new Error(`Odmowa: ${host} nie jest lokalnym adresem.`);
}

if (!existsSync(".env.local")) {
  writeFileSync(
    ".env.local",
    `NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}\n`,
  );
}

const file = "tests/fixtures/local-users.local.json";
const password = () => `Test-${randomBytes(18).toString("base64url")}`;
const defaults = {
  admin: { email: "admin@servicedesk.test", password: password() },
  employee: { email: "pracownik@servicedesk.test", password: password() },
  employeeNoProfile: { email: "pracownik-bez-profilu@servicedesk.test", password: password() },
  noRole: { email: "bez-roli@servicedesk.test", password: password() },
  fakeAdmin: { email: "podszywacz@servicedesk.test", password: password() },
};
// Istniejące hasła zostają; brakujące konta są dopisywane.
const users = { ...defaults, ...(existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}) };
mkdirSync("tests/fixtures", { recursive: true });
writeFileSync(file, `${JSON.stringify(users, null, 2)}\n`);

const metadata = {
  admin: { app_metadata: { role: "admin" } },
  employee: { app_metadata: { role: "employee" } },
  employeeNoProfile: { app_metadata: { role: "employee" } },
  noRole: {},
  fakeAdmin: { user_metadata: { role: "admin" } },
};

const supabase = createClient(status.API_URL, status.SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
if (error) throw error;

for (const [name, user] of Object.entries(users)) {
  const attributes = { ...user, email_confirm: true, ...metadata[name] };
  const existing = data.users.find((candidate) => candidate.email === user.email);
  const result = existing
    ? await supabase.auth.admin.updateUserById(existing.id, attributes)
    : await supabase.auth.admin.createUser(attributes);
  if (result.error) throw result.error;
}
console.log("Lokalne konta testowe gotowe.");

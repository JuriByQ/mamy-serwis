import type { Metadata } from "next";
import { LoginForm } from "@/modules/auth/login-form";

export const metadata: Metadata = { title: "Logowanie" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-4 pt-16">
      <p className="text-muted-foreground text-sm">ServiceDesk</p>
      <h1 className="text-2xl font-semibold">Logowanie</h1>
      <LoginForm />
    </main>
  );
}

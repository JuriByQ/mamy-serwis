import type { Metadata } from "next";
import Image from "next/image";
import board from "@/assets/logo-logowanie.svg";
import { RegisterForm } from "@/modules/auth/register-form";

export const metadata: Metadata = { title: "Rejestracja" };

export default function RegisterPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-4 pt-16">
      <Image src={board} alt="mamyserwis" preload className="mb-6 h-auto w-full rounded-xl" />
      <h1 className="text-2xl font-semibold">Rejestracja</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Załóż konto, a administrator nada Ci dostęp do aplikacji.
      </p>
      <RegisterForm />
    </main>
  );
}

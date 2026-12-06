import type { Metadata } from "next";
import Image from "next/image";
import board from "@/assets/logo-logowanie.svg";
import { LoginForm } from "@/modules/auth/login-form";

export const metadata: Metadata = { title: "Logowanie" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm p-4 pt-16">
      <Image src={board} alt="mamyserwis" preload className="mb-6 h-auto w-full rounded-xl" />
      <h1 className="text-2xl font-semibold">Logowanie</h1>
      <LoginForm />
    </main>
  );
}

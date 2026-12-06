import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Nie znaleziono strony" };

export default function NotFound() {
  return (
    <main className="p-4 md:p-8">
      <h1 className="text-2xl font-semibold">Nie znaleziono strony</h1>
      <p className="text-muted-foreground mt-2">Ten adres nie istnieje.</p>
      <Link href="/" className="mt-4 inline-block underline">
        Wróć do strony głównej
      </Link>
    </main>
  );
}

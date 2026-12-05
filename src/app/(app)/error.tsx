"use client";

export default function AppError() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">Coś poszło nie tak</h1>
      <p className="text-muted-foreground mt-2">Odśwież stronę i spróbuj ponownie.</p>
    </section>
  );
}

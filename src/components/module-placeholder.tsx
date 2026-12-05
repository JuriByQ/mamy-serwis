export function ModulePlaceholder({ title, stage }: { title: string; stage: string }) {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground mt-2">
        Ta funkcja nie jest jeszcze gotowa. Powstanie na etapie {stage}.
      </p>
    </section>
  );
}

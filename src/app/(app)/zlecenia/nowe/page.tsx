import type { Metadata } from "next";
import { IntakeForm } from "@/modules/intake/intake-form";
import { listServices } from "@/modules/services/queries";

export const metadata: Metadata = { title: "Nowe zlecenie" };

export default async function NewOrderPage() {
  const services = (await listServices()).filter((service) => service.is_active);

  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Nowe zlecenie</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Wersja robocza: można wypełnić i sprawdzić dane urządzenia oraz usług. Zleceń jeszcze nie
        zapisujemy.
      </p>
      <IntakeForm services={services} />
    </section>
  );
}

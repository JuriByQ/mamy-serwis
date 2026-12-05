type Named = {
  first_name: string | null;
  last_name: string | null;
  email?: string | null;
  phone?: string | null;
};

export const fullName = (customer: Named) =>
  [customer.first_name, customer.last_name].filter(Boolean).join(" ");

/** Nazwa na listach; bez imienia i nazwiska pokazuje e-mail albo telefon. */
export const displayName = (customer: Named) =>
  fullName(customer) || customer.email || customer.phone || "Klient bez nazwiska";

/** Telefon obok nazwy: pusty, gdy go brak albo sam pełni rolę nazwy. */
export const extraPhone = (name: string, phone: string | null) =>
  phone && phone !== name ? phone : "";

export function customerLabel(customer: Named) {
  const name = displayName(customer);
  const phone = extraPhone(name, customer.phone ?? null);
  return phone ? `${name} (${phone})` : name;
}

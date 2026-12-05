export const displayName = (customer: { first_name: string | null; last_name: string }) =>
  [customer.first_name, customer.last_name].filter(Boolean).join(" ");

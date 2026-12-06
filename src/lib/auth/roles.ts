type RoleSource = { app_metadata?: Record<string, unknown>; user_metadata?: unknown };

/** Rola tylko z `app_metadata`: `user_metadata` użytkownik może zmienić sam. */
export function isStaff(user: RoleSource | null | undefined) {
  const role = user?.app_metadata?.role;
  return role === "admin" || role === "employee";
}

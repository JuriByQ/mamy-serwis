/** Uprawnienia tylko z `app_metadata`: `user_metadata` użytkownik może zmienić sam. */
export function isAdmin(
  user: { app_metadata?: Record<string, unknown>; user_metadata?: unknown } | null | undefined,
) {
  return user?.app_metadata?.role === "admin";
}

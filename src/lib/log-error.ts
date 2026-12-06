/**
 * Ślad nieudanej operacji w logach serwera. Tylko nazwa i kod: komunikaty bazy
 * potrafią zawierać dane klientów (np. „Key (email)=(…)”).
 */
export function logError(operation: string, error: unknown) {
  const { code, status } = (error ?? {}) as { code?: unknown; status?: unknown };
  const value = code ?? status;
  const safe =
    /^[A-Za-z0-9_]{1,40}$/.test(String(value)) && value !== undefined ? value : "unknown";
  console.error(`[servicedesk] ${operation} code=${safe}`);
}

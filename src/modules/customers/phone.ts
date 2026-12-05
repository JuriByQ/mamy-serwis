/** Same cyfry numeru, bez polskiego kierunkowego. `null`, gdy to nie jest numer telefonu. */
export function normalizePhone(input: string): string | null {
  const text = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, "");
  if (!text.startsWith("+") && digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("48")) digits = digits.slice(2);
  return digits.length >= 3 && digits.length <= 15 ? digits : null;
}

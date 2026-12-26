/**
 * Turns what a Guest typed into the 11 digits N8N expects (DDD + 9 digits), or
 * null when it is not a complete Brazilian mobile number.
 * The rule is in docs/n8n-contract.md, "Phone numbers".
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('55')) digits = digits.slice(2);
  return /^[1-9]{2}9\d{8}$/.test(digits) ? digits : null;
}

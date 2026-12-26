// Formatting and checks for the Dados da empresa (src/data/site.json), kept
// free of Astro imports so they can be tested with node --test.

/**
 * CPF (000.000.000-00) or CNPJ (00.000.000/0000-00). From July 2026 the first
 * twelve characters of a new CNPJ may be letters as well as digits.
 */
const cpf = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;
const cnpj = /^[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}$/;

export const isTaxId = (value: string) => cpf.test(value) || cnpj.test(value);

/** "CPF" or "CNPJ", by the format of the number. */
export const taxIdLabel = (value: string) => (cpf.test(value) ? 'CPF' : 'CNPJ');

/** A phone number as digits with the country code, e.g. 5531983020807. */
export const isPhoneDigits = (value: string) => /^[1-9]\d{7,14}$/.test(value);

/**
 * Brazilian numbers (55 + area code + 8 or 9 digits): +55 31 98302-0807 or
 * +55 31 3333-4444. Any other number: + followed by its digits.
 */
export function formatPhone(digits: string) {
  const br = digits.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return br ? `+55 ${br[1]} ${br[2]}-${br[3]}` : `+${digits}`;
}

/** tel: link for a number stored as digits. */
export const telUrl = (digits: string) => `tel:+${digits}`;

/** wa.me link that opens a chat with the message pre-filled. */
export const whatsappLink = (digits: string, text: string) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;

export interface Address {
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

/** "Rua X, 100, sala 2 · Centro · Belo Horizonte/MG · 30000-000", skipping empty parts. */
export function formatAddress(a: Address) {
  const street = [a.street, a.number, a.complement].filter(Boolean).join(', ');
  const city = [a.city, a.state].filter(Boolean).join('/');
  return [street, a.district, city, a.postalCode].filter(Boolean).join(' · ');
}

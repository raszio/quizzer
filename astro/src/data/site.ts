// Company and contact details shown across the site. The Dados da empresa are
// edited in the CMS (site.json, docs/adr/0008-company-details-in-one-cms-data-file.md)
// and parsed on load, so a bad value fails the build. The values below them are
// a developer's to change.
import { z } from 'astro/zod';
import { locales, type Localized } from '../i18n/locales';
import { formatAddress, formatPhone, isPhoneDigits, isTaxId, taxIdLabel, whatsappLink } from '../lib/company';
import type { IconName } from '../lib/icons';
import type { CompanyInfo } from '../lib/structured-data';
import { localizedText, text } from '../lib/schemas';
import { placeholderCompany } from '../lib/placeholders';
import { siteConfig } from '../../site.config';
import data from './site.json';

/** An optional field: the CMS saves an empty one as "", which counts as not set. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());
const phone = z.string().refine(isPhoneDigits, 'digits with the country code, e.g. 5531900000000');
const url = z.url({ protocol: /^https$/ });
/** A text per Locale that may be left empty in every Locale. */
const optionalLocalized = z
  .record(z.string(), z.string())
  .optional()
  .transform((v) => (v && Object.values(v).some((s) => s.trim()) ? (v as Localized<string>) : undefined));

const site = z
  .object({
    name: text,
    description: localizedText,
    legalName: text,
    taxId: z.string().refine(isTaxId, 'a CPF (000.000.000-00) or CNPJ (00.000.000/0000-00)'),
    email: z.email(),
    // Optional: without it, or with the template's placeholder, no page links to WhatsApp.
    whatsapp: z.preprocess((v) => (v === placeholderCompany.whatsapp ? undefined : v), optional(phone)),
    phone: optional(phone),
    mobile: optional(phone),
    address: z.object({
      street: optional(text),
      number: optional(text),
      complement: optional(text),
      district: optional(text),
      city: optional(text),
      state: optional(z.string().regex(/^[A-Z]{2}$/, 'the two-letter state, e.g. SP')),
      postalCode: optional(z.string().regex(/^\d{5}-\d{3}$/, 'a CEP, e.g. 30160-010')),
    }),
    maps: optional(url),
    social: z.object({
      facebook: optional(url),
      instagram: optional(url),
      linkedin: optional(url),
      pinterest: optional(url),
      x: optional(url),
      youtube: optional(url),
    }),
    hours: z.object({ regular: localizedText, emergencies: optionalLocalized }),
  })
  .parse(data);

export const company = {
  brand: site.name,
  legalName: site.legalName,
  taxId: site.taxId,
  /** "CPF" or "CNPJ". */
  taxIdLabel: taxIdLabel(site.taxId),
  /** e.g. Belo Horizonte/MG; empty when the address has no city. */
  city: [site.address.city, site.address.state].filter(Boolean).join('/'),
  address: site.address,
  /** The address on one line, empty when no part of it is filled in. */
  addressLine: formatAddress(site.address),
  maps: site.maps,
};

/** Fallback meta description and footer tagline. */
export const siteDescription: Localized<string> = site.description;

export const contact = {
  /** Undefined when the site has no WhatsApp. */
  whatsapp: site.whatsapp ? { digits: site.whatsapp, display: formatPhone(site.whatsapp) } : undefined,
  /** Landline and mobile, when set: { digits, display }. */
  phone: site.phone && { digits: site.phone, display: formatPhone(site.phone) },
  mobile: site.mobile && { digits: site.mobile, display: formatPhone(site.mobile) },
  email: site.email,
  /** Where the contact form posts (site.config.ts); empty hides the form. */
  formEndpoint: siteConfig.contactForm as string,
};

/** Social networks that are filled in, in display order. */
const networks: { key: keyof typeof site.social; label: string; icon: IconName }[] = [
  { key: 'instagram', label: 'Instagram', icon: 'simple-icons:instagram' },
  { key: 'facebook', label: 'Facebook', icon: 'simple-icons:facebook' },
  { key: 'linkedin', label: 'LinkedIn', icon: 'simple-icons:linkedin' },
  { key: 'youtube', label: 'YouTube', icon: 'simple-icons:youtube' },
  { key: 'x', label: 'X', icon: 'simple-icons:x' },
  { key: 'pinterest', label: 'Pinterest', icon: 'simple-icons:pinterest' },
];
export const social = networks.flatMap(({ key, label, icon }) => (site.social[key] ? [{ label, icon, url: site.social[key]! }] : []));

/** emergencies is empty when the CMS leaves it out. */
export const hours = Object.fromEntries(
  locales.map((l) => [l, { regular: site.hours.regular[l], emergencies: site.hours.emergencies?.[l]?.trim() ?? '' }]),
) as Localized<{ regular: string; emergencies: string }>;


/** wa.me link that opens a chat with the message pre-filled (see ui.whatsapp for the messages); undefined without WhatsApp. */
export const whatsappUrl = (text: string) => (contact.whatsapp ? whatsappLink(contact.whatsapp.digits, text) : undefined);

/** The Dados da empresa as the schema.org Organization reads them (lib/structured-data.ts). */
export const companyInfo: CompanyInfo = {
  name: site.name,
  legalName: site.legalName,
  taxId: site.taxId,
  email: site.email,
  telephone: (site.phone ?? site.mobile ?? site.whatsapp) && `+${site.phone ?? site.mobile ?? site.whatsapp}`,
  address: {
    street: [site.address.street, site.address.number, site.address.complement].filter(Boolean).join(', ') || undefined,
    locality: site.address.city,
    region: site.address.state,
    postalCode: site.address.postalCode,
  },
  profiles: social.map((s) => s.url),
};

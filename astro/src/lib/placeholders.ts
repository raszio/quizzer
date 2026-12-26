// The template ships with placeholder settings so a new site builds on day one.
// These find the ones still left, so the build can warn until each is replaced
// (run by the placeholders integration in astro.config.mjs). Kept free of
// Astro imports so they can be tested with node --test.

/** The template's values in the Dados da empresa (src/data/site.json). */
export const placeholderCompany = {
  name: 'Nome da empresa',
  legalName: 'Razão Social Ltda',
  taxId: '00.000.000/0000-00',
  email: 'contato@example.com',
  /** Treated as no WhatsApp at all, so no page links to it. */
  whatsapp: '5500000000000',
} as const;

/** The template's values in site.config.ts. */
export const placeholderConfig = {
  url: 'https://example.com',
  repo: 'owner/repository',
} as const;

/** Text of the notice at the top of the template's Política de privacidade, to delete once a lawyer has reviewed it. */
export const templateNotice = 'apague este aviso antes de publicar';

interface Settings {
  config: { url: string; repo: string; contactForm: string; bucketAccessKeyId: string };
  company: Partial<Record<keyof typeof placeholderCompany, string>>;
  /** Image names in the image registry. */
  images: string[];
  /** Content files, to find template notices left in them. */
  content?: { path: string; text: string }[];
}

/** One line per setting that still holds the template's value, or is missing. */
export function placeholderWarnings({ config, company, images, content = [] }: Settings): string[] {
  const warnings: string[] = [];
  if (config.url === placeholderConfig.url) warnings.push(`site.config.ts: url is still ${placeholderConfig.url}`);
  if (config.repo === placeholderConfig.repo) warnings.push(`site.config.ts: repo is still ${placeholderConfig.repo}; the CMS cannot save`);
  if (!config.contactForm) warnings.push('site.config.ts: contactForm is empty, so the contact page has no form');
  if (!config.bucketAccessKeyId) warnings.push('site.config.ts: bucketAccessKeyId is empty, so the CMS cannot upload images');
  for (const [key, value] of Object.entries(placeholderCompany)) {
    if (company[key as keyof typeof placeholderCompany] === value) warnings.push(`src/data/site.json: ${key} is still "${value}"`);
  }
  if (!images.includes('brand/logo.svg')) warnings.push('src/data/images.json: no brand/logo.svg, so the header shows the company name as text');
  for (const { path, text } of content) if (text.includes(templateNotice)) warnings.push(`${path}: still the template text; review it and delete its notice`);
  return warnings;
}

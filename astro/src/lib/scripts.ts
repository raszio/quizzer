// Checks and consent rules for the Scripts edited in the CMS (src/data/scripts.json,
// docs/adr/0009-cms-scripts-with-optional-consent-gating.md). No Astro imports:
// the consent part also runs in the browser, and all of it is tested with node --test.

export const placements = ['head', 'bodyStart', 'bodyEnd'] as const;
export type Placement = (typeof placements)[number];

/** Categories a visitor can allow. "Necessários" is not one: those Scripts always run. */
export const categories = ['analytics', 'marketing'] as const;
export type Category = (typeof categories)[number];

/** Tags whose opening and closing counts must match, or the rest of the page is swallowed. */
const paired = ['script', 'noscript', 'iframe', 'style', 'template'];

/** The paired tags that are opened and closed a different number of times. */
export function unbalancedTags(html: string) {
  const count = (re: RegExp) => html.match(re)?.length ?? 0;
  return paired.filter((tag) => count(new RegExp(`<${tag}\\b`, 'gi')) !== count(new RegExp(`</${tag}\\s*>`, 'gi')));
}

/** localStorage key holding the visitor's Consentimento. */
export const consentKey = 'consent';
/** A Consentimento is asked again after this long. */
export const consentMaxAgeMs = 365 * 24 * 60 * 60 * 1000;

export interface Consent {
  categories: Category[];
  /** ISO date of the choice. */
  date: string;
  version: string;
}

/** Changes when the set of categories in use changes, which asks every visitor again. */
export const consentVersion = (inUse: readonly Category[]) => [...inUse].sort().join(',');

/** The categories a stored Consentimento allows, or null when the visitor must be asked (again). */
export function allowedCategories(stored: string | null, inUse: readonly Category[], now: number): Category[] | null {
  if (!stored) return null;
  try {
    const consent = JSON.parse(stored) as Partial<Consent>;
    if (consent.version !== consentVersion(inUse)) return null;
    const date = Date.parse(consent.date ?? '');
    if (!(now - date < consentMaxAgeMs)) return null;
    if (!Array.isArray(consent.categories)) return null;
    return consent.categories.filter((c) => inUse.includes(c));
  } catch {
    return null;
  }
}

export const storedConsent = (allowed: Category[], inUse: readonly Category[], now: number): string =>
  JSON.stringify({ categories: allowed, date: new Date(now).toISOString(), version: consentVersion(inUse) } satisfies Consent);

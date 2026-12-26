// Page copy of a marketing page in one Locale (src/content/page-copy.ts), with
// its {tokens} filled from the values the page gives (lib/fill.ts).
import { getEntry, type CollectionEntry, type DataEntryMap } from 'astro:content';
import { fillAll } from '../lib/fill';
import type { Locale } from '../i18n/locales';

const files = {
  homePage: 'home',
  servicesPage: 'services',
  contactPage: 'contact',
  sentPage: 'sent',
} as const;

export async function pageCopy<C extends keyof typeof files & keyof DataEntryMap>(
  collection: C,
  locale: Locale,
  values: Record<string, string | number> = {},
  /** Per field, the tokens the page fills itself later, e.g. { signUpMessage: ['plan'] } (see fillAll). */
  later: Record<string, string[]> = {},
): Promise<CollectionEntry<C>['data']> {
  const file = `src/content/pages/${locale}/${files[collection]}.json`;
  const entry = await getEntry(collection, `${locale}/${files[collection]}`);
  if (!entry) throw new Error(`page copy: ${file} is missing`);
  try {
    return fillAll(entry.data as CollectionEntry<C>['data'], values, later);
  } catch (e) {
    throw new Error(`${file}: ${(e as Error).message}`, { cause: e });
  }
}

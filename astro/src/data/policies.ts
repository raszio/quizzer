// Policies (src/content/policies/<locale>), in display order.
import { getCollection, type CollectionEntry } from 'astro:content';
import { inSiteLocale, localeInfo, localized, splitEntryId, type Locale } from '../i18n/locales';

export type Policy = CollectionEntry<'policies'>;

export function policyUrl(policy: Policy) {
  const { locale, slug } = splitEntryId(policy.id);
  return localized(`/policies/${slug}/`, locale);
}

export async function getPolicies(locale: Locale): Promise<Policy[]> {
  const policies = await getCollection('policies', (p) => inSiteLocale(p) && splitEntryId(p.id).locale === locale);
  return policies.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title, localeInfo[locale].htmlLang));
}

export async function policyPaths(locale: Locale) {
  return (await getPolicies(locale)).map((policy) => ({ params: { slug: splitEntryId(policy.id).slug }, props: { policy } }));
}

// The site's Locales and how they map to URLs. Which Locales are on is set in
// site.config.ts; the first is the default and is unprefixed, every other
// Locale lives under /<locale>/.
import type { IconName } from '../lib/icons.ts';
import { siteConfig, type KnownLocale } from '../../site.config.ts';

export const locales = siteConfig.locales;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = locales[0];

/** The Locales served under /<locale>/: every one but the default. */
export const prefixedLocales: Locale[] = locales.filter((l) => l !== defaultLocale);

/** true when the site has more than one Locale: the Language switcher and hreflang links show only then. */
export const multilingual = locales.length > 1;

/** A value written once per Locale, e.g. a label or a plan name. */
export type Localized<T = string> = Record<Locale, T>;

/** A page's path in each Locale it exists in (hreflang links, language switcher). */
export type Alternates = Partial<Record<Locale, string>>;

/**
 * Path helpers for a list of Locales, the first being the default. The site's
 * own are exported below; tests build their own with more Locales.
 */
export function localeRouting<L extends string>(list: readonly L[]) {
  const fallback = list[0];
  const prefixed = list.filter((l) => l !== fallback);
  const prefixOf = (path: string) => prefixed.find((l) => path === `/${l}` || path.startsWith(`/${l}/`));
  /** "/en/blog/" → "/blog/". */
  const unlocalized = (path: string) => {
    const locale = prefixOf(path);
    return locale ? path.slice(locale.length + 1) || '/' : path;
  };
  /** "/blog/" in en → "/en/blog/". Takes an unprefixed path. */
  const localized = (path: string, locale: L) => (locale === fallback ? path : `/${locale}${path}`);
  return {
    /** "/en/blog/" → "en", "/blog/" → the default Locale. */
    localeOf: (path: string): L => prefixOf(path) ?? fallback,
    unlocalized,
    localized,
    /** The same path in another Locale: "/en/services/" → "/services/" for pt. */
    translatePath: (path: string, to: L) => localized(unlocalized(path), to),
  };
}

export const { localeOf, unlocalized, localized, translatePath } = localeRouting<Locale>(locales);

/** "pt/email/gmail" → { locale: "pt", slug: "email/gmail" }. Content entries live in a folder per Locale. */
export function splitEntryId(id: string): { locale: Locale; slug: string } {
  const [locale, ...rest] = id.split('/');
  if (!(locales as readonly string[]).includes(locale) || !rest.length) {
    throw new Error(`content: "${id}" is not in a Locale folder (${locales.join(', ')})`);
  }
  return { locale: locale as Locale, slug: rest.join('/') };
}

/**
 * Content entries of the site's Locales only: a folder of a Locale that is not
 * on (e.g. content/pages/en/ on a pt-only site) is kept for later, not built.
 */
export const inSiteLocale = (entry: { id: string }) => (locales as readonly string[]).includes(entry.id.split('/')[0]);

/**
 * getStaticPaths of a page under src/pages/[locale]/: one path per prefixed
 * Locale, or none on a site with one Locale.
 */
export function localePaths() {
  return prefixedLocales.map((locale) => ({ params: { locale } }));
}

/**
 * getStaticPaths of a dynamic page under src/pages/[locale]/: the paths of
 * every prefixed Locale, each with its `locale` param.
 */
export async function eachPrefixedLocale<P extends { params: Record<string, string | undefined> }>(paths: (locale: Locale) => Promise<P[]>) {
  const all = await Promise.all(prefixedLocales.map(async (locale) => (await paths(locale)).map((p) => ({ ...p, params: { ...p.params, locale } }))));
  return all.flat();
}

/** Display details of each Locale the template knows. */
export const localeInfo: Record<KnownLocale, { name: string; short: string; htmlLang: string; ogLocale: string; flag: IconName }> = {
  pt: { name: 'Português (Brasil)', short: 'PT', htmlLang: 'pt-BR', ogLocale: 'pt_BR', flag: 'flag:br-4x3' },
  en: { name: 'English', short: 'EN', htmlLang: 'en', ogLocale: 'en_US', flag: 'flag:us-4x3' },
};

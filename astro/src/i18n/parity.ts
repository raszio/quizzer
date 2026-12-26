// Every page exists in every Locale (docs/adr/0004-full-locale-parity-enforced-at-build.md).
// Checked on the built HTML: each page's hreflang links must name a built page
// in every Locale, and that page must link back. Run by the locale-parity
// integration in astro.config.mjs, only on a site with more than one Locale.
import { localeInfo, localeRouting, locales, type Locale } from './locales.ts';
import type { KnownLocale } from '../../site.config.ts';

/** The check for a list of Locales, the first being the default. The site's own is exported below. */
export function parityCheck<L extends KnownLocale>(list: readonly L[]) {
  const { localeOf } = localeRouting(list);
  const byHreflang = new Map(list.map((l) => [localeInfo[l].htmlLang, l]));
  type Alternates = Partial<Record<L, string>>;

  /**
   * The hreflang links of a built page as pathnames. Undefined for HTML that
   * Layout did not render (redirect pages, which have no og:site_name). A Layout
   * page whose links are missing or written differently gets none, and is
   * reported by parityErrors rather than skipped.
   */
  function alternatesOf(html: string): Alternates | undefined {
    if (!html.includes('<meta property="og:site_name"')) return undefined;
    const alternates: Alternates = {};
    for (const [, hreflang, href] of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)) {
      const locale = byHreflang.get(hreflang);
      // Decoded, as Astro names built pages: /blog/introdução/, not /blog/introdu%C3%A7%C3%A3o/.
      if (locale) alternates[locale] = decodeURI(new URL(href).pathname);
    }
    return alternates;
  }

  /** Problems with the Locale versions of the given pages (pathname → its alternates). */
  function parityErrors(pages: Map<string, Alternates>): string[] {
    const errors: string[] = [];
    for (const [path, alternates] of pages) {
      const own = localeOf(path);
      if (alternates[own] !== path) {
        errors.push(
          alternates[own]
            ? `${path} links ${alternates[own]} as its ${own} version instead of itself`
            : `${path} has no hreflang link to itself (${own})`,
        );
        continue;
      }
      for (const locale of list.filter((l) => l !== own)) {
        const other = alternates[locale];
        if (!other) errors.push(`${path} has no ${locale} version`);
        else if (!pages.has(other)) errors.push(`${path} links ${other} as its ${locale} version, which does not exist`);
        else if (pages.get(other)![own] !== path) {
          errors.push(`${path} links ${other} as its ${locale} version, but that page links ${pages.get(other)![own]} back`);
        }
      }
    }
    return errors;
  }

  return { alternatesOf, parityErrors };
}

export const { alternatesOf, parityErrors } = parityCheck<Locale>(locales);

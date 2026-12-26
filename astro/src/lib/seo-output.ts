// What a built page says about itself to search engines, the checks on it, and
// the sitemap made from it (docs/adr/0010-seo-tags-built-in-code-with-cms-overrides.md).
// The built HTML is the only source: a page is in the sitemap because it is
// indexable, with the lastmod and alternates its own tags give. Run by the
// seo-output integration in astro.config.mjs.

export interface PageFacts {
  canonical?: string;
  noindex: boolean;
  title?: string;
  description?: string;
  /** og:updated_time. */
  lastmod?: string;
  /** hreflang → absolute URL, x-default included. */
  alternates: [string, string][];
  /** Text of each JSON-LD block. */
  jsonLd: string[];
  /** og:image, og:image:width and og:image:height, when present. */
  image: { url?: string; width?: string; height?: string };
}

const decode = (text: string) =>
  text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos));/gi, (_, dec, hex, name) =>
    dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name as string]!,
  );

/** The search tags of a built page. Undefined for HTML that Layout did not render (redirect pages, which have no og:site_name). */
export function pageFacts(html: string): PageFacts | undefined {
  const head = html.slice(0, html.indexOf('</head>'));
  if (!head.includes('<meta property="og:site_name"')) return undefined;
  const meta = new Map([...head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)].map(([, key, value]) => [key, decode(value)]));
  return {
    canonical: head.match(/<link rel="canonical" href="([^"]+)"/)?.[1],
    noindex: /\bnoindex\b/.test(meta.get('robots') ?? ''),
    title: head.match(/<title>([^<]*)<\/title>/)?.[1].trim() || undefined,
    description: meta.get('description')?.trim() || undefined,
    lastmod: meta.get('og:updated_time'),
    alternates: [...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href]),
    jsonLd: [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, text]) => text),
    image: { url: meta.get('og:image'), width: meta.get('og:image:width'), height: meta.get('og:image:height') },
  };
}

/** Problems with the search tags of an indexable page. Pages kept out of search engines are not checked. */
export function seoErrors(path: string, page: PageFacts): string[] {
  if (page.noindex) return [];
  const errors: string[] = [];
  if (!page.canonical) errors.push(`${path} has no canonical link`);
  if (!page.title) errors.push(`${path} has no <title>`);
  if (!page.description) errors.push(`${path} has no description`);
  else if (page.description.length > 160) errors.push(`${path}: its description has ${page.description.length} characters, more than 160`);
  if (page.jsonLd.length !== 1) errors.push(`${path} has ${page.jsonLd.length} JSON-LD blocks instead of one`);
  for (const text of page.jsonLd) {
    try {
      JSON.parse(text);
    } catch (e) {
      errors.push(`${path}: its JSON-LD does not parse (${(e as Error).message})`);
    }
  }
  if (page.image.url && !(page.image.width && page.image.height)) errors.push(`${path}: its og:image has no width and height`);
  return errors;
}

const xml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A sitemap of the indexable pages, each with its lastmod and its versions in every Locale. */
export function sitemap(pages: PageFacts[]): string {
  const urls = pages
    .filter((page) => !page.noindex && page.canonical)
    .sort((a, b) => a.canonical!.localeCompare(b.canonical!))
    .map((page) => {
      const lines = [`<loc>${xml(page.canonical!)}</loc>`];
      if (page.lastmod) lines.push(`<lastmod>${xml(page.lastmod)}</lastmod>`);
      for (const [lang, href] of page.alternates) lines.push(`<xhtml:link rel="alternate" hreflang="${xml(lang)}" href="${xml(href)}"/>`);
      return `<url>${lines.join('')}</url>`;
    });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('\n') +
    '\n</urlset>\n'
  );
}

/** The sitemap index robots.txt and every page point at, listing the one sitemap. */
export function sitemapIndex(sitemapUrl: string): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    `<sitemap><loc>${xml(sitemapUrl)}</loc></sitemap>\n` +
    '</sitemapindex>\n'
  );
}

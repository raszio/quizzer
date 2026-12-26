// Points crawlers at the sitemap. /search is left crawlable on purpose: blocking it
// would hide its noindex tag, and Google could then index the bare URL from links.
// /admin/ (the CMS) is blocked: no page links to it, and it keeps its own noindex.
import type { APIContext } from 'astro';

export function GET(context: APIContext) {
  const sitemap = new URL('sitemap-index.xml', context.site);
  return new Response(`User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${sitemap.href}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

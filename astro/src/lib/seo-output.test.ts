import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageFacts, seoErrors, sitemap, sitemapIndex, type PageFacts } from './seo-output.ts';

const head = (tags: string) => `<html><head><meta property="og:site_name" content="Acme">${tags}</head><body></body></html>`;
const good = head(
  '<title>Hospedagem | Acme</title>' +
    '<meta name="description" content="Sites no ar com backup &amp; suporte.">' +
    '<link rel="canonical" href="https://acme.test/services/hosting/">' +
    '<link rel="alternate" hreflang="pt-BR" href="https://acme.test/services/hosting/">' +
    '<link rel="alternate" hreflang="en" href="https://acme.test/en/services/hosting/">' +
    '<meta property="og:updated_time" content="2026-10-16T11:00:00.000Z">' +
    '<meta property="og:image" content="https://acme.test/_astro/a.jpg">' +
    '<meta property="og:image:width" content="1200">' +
    '<meta property="og:image:height" content="630">' +
    '<script type="application/ld+json">{"@context":"https://schema.org"}</script>',
);

test('the facts of a page come from its own head', () => {
  const page = pageFacts(good)!;
  assert.equal(page.title, 'Hospedagem | Acme');
  assert.equal(page.description, 'Sites no ar com backup & suporte.');
  assert.equal(page.canonical, 'https://acme.test/services/hosting/');
  assert.equal(page.lastmod, '2026-10-16T11:00:00.000Z');
  assert.deepEqual(page.alternates, [
    ['pt-BR', 'https://acme.test/services/hosting/'],
    ['en', 'https://acme.test/en/services/hosting/'],
  ]);
  assert.equal(page.noindex, false);
  assert.deepEqual(seoErrors('/services/hosting/', page), []);
});

test('redirect pages, which Layout does not render, have no facts', () => {
  assert.equal(pageFacts('<html><head><meta http-equiv="refresh" content="0;url=/blog/"></head></html>'), undefined);
});

test('an indexable page must have a title, a short description, one JSON-LD block that parses and a sized share image', () => {
  const bad = pageFacts(head('<meta name="description" content="' + 'a'.repeat(161) + '"><meta property="og:image" content="x.jpg"><script type="application/ld+json">{oops</script><script type="application/ld+json">{}</script>'))!;
  assert.deepEqual(seoErrors('/x/', bad), [
    '/x/ has no canonical link',
    '/x/ has no <title>',
    '/x/: its description has 161 characters, more than 160',
    '/x/ has 2 JSON-LD blocks instead of one',
    `/x/: its JSON-LD does not parse (${(() => { try { JSON.parse('{oops'); } catch (e) { return (e as Error).message; } })()})`,
    '/x/: its og:image has no width and height',
  ]);
});

test('a page kept out of search engines is not checked and not in the sitemap', () => {
  const page = pageFacts(head('<link rel="canonical" href="https://acme.test/search/"><meta name="robots" content="noindex">'))!;
  assert.equal(page.noindex, true);
  assert.deepEqual(seoErrors('/search/', page), []);
  assert.ok(!sitemap([page]).includes('/search/'));
});

test('the sitemap lists each indexable page with its lastmod and alternates', () => {
  const plain: PageFacts = { canonical: 'https://acme.test/', noindex: false, alternates: [], jsonLd: [], image: {} };
  const text = sitemap([pageFacts(good)!, plain]);
  assert.match(text, /xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml"/);
  assert.match(
    text,
    /<url><loc>https:\/\/acme.test\/services\/hosting\/<\/loc><lastmod>2026-10-16T11:00:00.000Z<\/lastmod><xhtml:link rel="alternate" hreflang="pt-BR" href="https:\/\/acme.test\/services\/hosting\/"\/><xhtml:link rel="alternate" hreflang="en" href="https:\/\/acme.test\/en\/services\/hosting\/"\/><\/url>/,
  );
  assert.match(text, /<url><loc>https:\/\/acme.test\/<\/loc><\/url>/);
  assert.ok(text.indexOf('https://acme.test/</loc>') < text.indexOf('/services/hosting/</loc>'), 'sorted by URL');
});

test('the sitemap index points at the sitemap', () => {
  assert.match(sitemapIndex('https://acme.test/sitemap-0.xml'), /<sitemap><loc>https:\/\/acme.test\/sitemap-0.xml<\/loc><\/sitemap>/);
});

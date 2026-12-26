import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parityCheck } from './parity.ts';

// A bilingual site, whatever site.config.ts turns on.
const { alternatesOf, parityErrors } = parityCheck(['pt', 'en'] as const);

const html = (links: string) => `<html><head><meta property="og:site_name" content="Acme">${links}</head></html>`;

test('alternatesOf reads the hreflang links of a page, keyed by Locale', () => {
  const page = html(
    '<link rel="alternate" hreflang="pt-BR" href="https://acme.test/blog/a/">' +
      '<link rel="alternate" hreflang="en" href="https://acme.test/en/blog/b/">' +
      '<link rel="alternate" hreflang="x-default" href="https://acme.test/blog/a/">',
  );
  assert.deepEqual(alternatesOf(page), { pt: '/blog/a/', en: '/en/blog/b/' });
});

test('alternatesOf returns no alternates for a site page whose hreflang links are missing or unreadable', () => {
  const page = '<html><head><meta property="og:site_name" content="Acme"><link hreflang="en" rel="alternate" href="https://acme.test/en/"></head></html>';
  assert.deepEqual(alternatesOf(page), {});
  assert.deepEqual(parityErrors(new Map([['/x/', {}]])), ['/x/ has no hreflang link to itself (pt)']);
});

test('alternatesOf returns undefined for HTML that is not a site page (redirect pages)', () => {
  const redirect = '<html><head><meta http-equiv="refresh" content="0;url=/blog/"><link rel="canonical" href="https://acme.test/blog/"></head></html>';
  assert.equal(alternatesOf(redirect), undefined);
});

test('parityErrors is empty when every page links an existing, reciprocal version in every Locale', () => {
  const pages = new Map([
    ['/blog/a/', { pt: '/blog/a/', en: '/en/blog/b/' }],
    ['/en/blog/b/', { pt: '/blog/a/', en: '/en/blog/b/' }],
  ]);
  assert.deepEqual(parityErrors(pages), []);
});

test('parityErrors reports a page with no version in a Locale', () => {
  const pages = new Map([['/blog/a/', { pt: '/blog/a/' }]]);
  assert.deepEqual(parityErrors(pages), ['/blog/a/ has no en version']);
});

test('parityErrors reports a version that was not built', () => {
  const pages = new Map([['/docs/x/', { pt: '/docs/x/', en: '/en/docs/x/' }]]);
  assert.deepEqual(parityErrors(pages), ['/docs/x/ links /en/docs/x/ as its en version, which does not exist']);
});

test('parityErrors reports versions that do not point back', () => {
  const pages = new Map([
    ['/blog/a/', { pt: '/blog/a/', en: '/en/blog/b/' }],
    ['/blog/c/', { pt: '/blog/c/', en: '/en/blog/b/' }],
    ['/en/blog/b/', { pt: '/blog/a/', en: '/en/blog/b/' }],
  ]);
  assert.deepEqual(parityErrors(pages), ['/blog/c/ links /en/blog/b/ as its en version, but that page links /blog/a/ back']);
});

test('parityErrors reports a page that does not list itself', () => {
  const pages = new Map([['/a/', { pt: '/b/', en: '/en/a/' }], ['/en/a/', { pt: '/b/', en: '/en/a/' }], ['/b/', { pt: '/b/', en: '/en/a/' }]]);
  assert.deepEqual(parityErrors(pages), ['/a/ links /b/ as its pt version instead of itself']);
});

test('alternatesOf reads non-ASCII paths decoded, as built pages are named', () => {
  const page = html('<link rel="alternate" hreflang="pt-BR" href="https://acme.test/blog/introdu%C3%A7%C3%A3o/">');
  assert.deepEqual(alternatesOf(page), { pt: '/blog/introdução/' });
});

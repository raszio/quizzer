import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localeRouting, locales, localeOf, localized, prefixedLocales, splitEntryId } from './locales.ts';

// A bilingual site, whatever site.config.ts turns on.
const { localeOf: of, localized: to, unlocalized, translatePath } = localeRouting(['pt', 'en'] as const);

test('localeOf reads the Locale from the path prefix, defaulting to the first Locale', () => {
  assert.equal(of('/'), 'pt');
  assert.equal(of('/services/'), 'pt');
  assert.equal(of('/en/'), 'en');
  assert.equal(of('/en'), 'en');
  assert.equal(of('/en/services/'), 'en');
  // Only a whole first segment counts
  assert.equal(of('/english/'), 'pt');
});

test('unlocalized strips the Locale prefix', () => {
  assert.equal(unlocalized('/en/'), '/');
  assert.equal(unlocalized('/en'), '/');
  assert.equal(unlocalized('/en/blog/x/'), '/blog/x/');
  assert.equal(unlocalized('/blog/x/'), '/blog/x/');
  assert.equal(unlocalized('/english/'), '/english/');
});

test('localized adds the prefix for every Locale but the default', () => {
  assert.equal(to('/', 'pt'), '/');
  assert.equal(to('/', 'en'), '/en/');
  assert.equal(to('/docs/email/gmail/', 'en'), '/en/docs/email/gmail/');
  assert.equal(to('/feed.xml', 'en'), '/en/feed.xml');
  assert.equal(to('/contact/', 'pt'), '/contact/');
});

test('translatePath moves a path between Locales', () => {
  assert.equal(translatePath('/services/', 'en'), '/en/services/');
  assert.equal(translatePath('/en/services/', 'pt'), '/services/');
  assert.equal(translatePath('/en/', 'en'), '/en/');
  assert.equal(translatePath('/', 'pt'), '/');
});

test('the default Locale can be any Locale, not only pt', () => {
  const english = localeRouting(['en', 'pt'] as const);
  assert.equal(english.localeOf('/blog/'), 'en');
  assert.equal(english.localeOf('/pt/blog/'), 'pt');
  assert.equal(english.localized('/blog/', 'pt'), '/pt/blog/');
});

test('a site with one Locale has no prefixed paths', () => {
  const single = localeRouting(['pt'] as const);
  assert.equal(single.localeOf('/en/'), 'pt');
  assert.equal(single.unlocalized('/en/x/'), '/en/x/');
});

test("the site's own helpers follow site.config.ts", () => {
  assert.equal(localeOf('/'), locales[0]);
  assert.equal(localized('/x/', locales[0]), '/x/');
  assert.deepEqual(prefixedLocales, locales.slice(1));
});

test('splitEntryId separates the Locale folder of a content entry from its slug', () => {
  const locale = locales[0];
  assert.deepEqual(splitEntryId(`${locale}/email/gmail`), { locale, slug: 'email/gmail' });
  assert.throws(() => splitEntryId('gmail'), /not in a Locale folder/);
  assert.throws(() => splitEntryId('xx/gmail'), /not in a Locale folder/);
});

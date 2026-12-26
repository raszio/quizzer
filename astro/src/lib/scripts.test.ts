import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowedCategories, consentMaxAgeMs, storedConsent, unbalancedTags } from './scripts.ts';

test('common snippets are balanced', () => {
  const gtm = `<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-XXXX" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`;
  const ga = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
<script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', 'G-XXXX');</script>`;
  assert.deepEqual(unbalancedTags(gtm), []);
  assert.deepEqual(unbalancedTags(ga), []);
  assert.deepEqual(unbalancedTags('<meta name="x" content="y">'), []);
});

test('an unclosed tag is reported', () => {
  assert.deepEqual(unbalancedTags('<script src="a.js">'), ['script']);
  assert.deepEqual(unbalancedTags('<SCRIPT>x()</script><noscript><iframe></noscript>'), ['iframe']);
});

const now = Date.parse('2026-10-16T12:00:00Z');

test('a stored choice is kept while the categories in use and the year last', () => {
  const stored = storedConsent(['analytics'], ['analytics', 'marketing'], now);
  assert.deepEqual(allowedCategories(stored, ['marketing', 'analytics'], now + 1000), ['analytics']);
  assert.equal(allowedCategories(stored, ['analytics', 'marketing'], now + consentMaxAgeMs), null, 'asked again after a year');
  assert.equal(allowedCategories(stored, ['analytics'], now), null, 'asked again when the categories change');
});

test('a rejection is a choice too, and a broken value asks again', () => {
  assert.deepEqual(allowedCategories(storedConsent([], ['marketing'], now), ['marketing'], now), []);
  assert.equal(allowedCategories(null, ['marketing'], now), null);
  assert.equal(allowedCategories('{not json', ['marketing'], now), null);
  assert.equal(allowedCategories('{"version":"marketing","date":"2026-10-16"}', ['marketing'], now), null);
});

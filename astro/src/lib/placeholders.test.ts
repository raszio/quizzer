import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeholderCompany, placeholderConfig, placeholderWarnings, templateNotice } from './placeholders.ts';

const done = {
  config: { url: 'https://acme.test', repo: 'acme/site', contactForm: 'https://usebasin.com/f/abc', bucketAccessKeyId: 'AKIATEST' },
  company: { name: 'Acme', legalName: 'Acme Ltda', taxId: '12.345.678/0001-95', email: 'oi@acme.test', whatsapp: '5531900000000' },
  images: ['brand/logo.svg'],
};

test('a site with every setting filled in gets no warning', () => {
  assert.deepEqual(placeholderWarnings(done), []);
});

test('the template as shipped warns about every placeholder', () => {
  const warnings = placeholderWarnings({ config: { ...placeholderConfig, contactForm: '', bucketAccessKeyId: '' }, company: placeholderCompany, images: [] });
  assert.equal(warnings.length, 2 + 2 + Object.keys(placeholderCompany).length + 1);
  assert.ok(warnings.some((w) => w.includes('url is still https://example.com')));
  assert.ok(warnings.some((w) => w.includes('whatsapp is still')));
  assert.ok(warnings.some((w) => w.includes('brand/logo.svg')));
});

test('an empty WhatsApp is a choice, not a placeholder', () => {
  assert.deepEqual(placeholderWarnings({ ...done, company: { ...done.company, whatsapp: '' } }), []);
});

test('a content file that still has the template notice is reported', () => {
  const content = [
    { path: 'src/content/policies/pt/privacy.mdx', text: `<Callout>Revise e ${templateNotice}.</Callout>` },
    { path: 'src/content/policies/pt/terms.mdx', text: 'Reviewed.' },
  ];
  assert.deepEqual(placeholderWarnings({ ...done, content }), [
    'src/content/policies/pt/privacy.mdx: still the template text; review it and delete its notice',
  ]);
});

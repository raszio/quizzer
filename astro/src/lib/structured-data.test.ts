import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blogPosting, jsonLd, pageGraph, person, service, techArticle, type PageInfo } from './structured-data.ts';

const site = new URL('https://acme.test');
const page: PageInfo = {
  site,
  company: {
    name: 'Acme',
    legalName: 'Acme Comércio Ltda',
    taxId: '12.345.678/0001-95',
    email: 'contato@acme.test',
    telephone: '+5531900000000',
    address: { locality: 'Belo Horizonte', region: 'MG' },
    profiles: ['https://www.linkedin.com/company/acme/'],
  },
  url: 'https://acme.test/blog/a/',
  locale: 'pt',
  name: 'Um artigo',
  description: 'Sobre algo.',
  image: 'https://acme.test/_astro/a.jpg',
  modified: new Date('2026-10-16T11:00:00Z'),
};
const home = { name: 'Início', url: 'https://acme.test/' };
/** A node as plain data, to read any property. */
const data = (node: unknown) => node as Record<string, unknown>;
const nodes = (graph: object) => (graph as { '@graph': Record<string, unknown>[] })['@graph'];

test('every page describes the Organization, the WebSite and itself, linked by @id', () => {
  const [org, site, webPage] = nodes(pageGraph(page, [], home));
  assert.equal(org['@id'], 'https://acme.test/#organization');
  assert.equal(org.taxID, '12.345.678/0001-95');
  assert.deepEqual(org.address, { '@type': 'PostalAddress', addressLocality: 'Belo Horizonte', addressRegion: 'MG', addressCountry: 'BR' });
  assert.deepEqual(org.sameAs, ['https://www.linkedin.com/company/acme/']);
  assert.deepEqual(site.publisher, { '@id': 'https://acme.test/#organization' });
  assert.deepEqual(webPage.isPartOf, { '@id': 'https://acme.test/#website' });
  assert.equal(webPage.inLanguage, 'pt-BR');
  assert.equal(webPage.dateModified, '2026-10-16T11:00:00.000Z');
});

test('a page below home gets a breadcrumb from home to itself', () => {
  const graph = nodes(pageGraph(page, [{ name: 'Blog', url: 'https://acme.test/blog/' }], home));
  const crumbs = graph.find((n) => n['@type'] === 'BreadcrumbList')!.itemListElement as Record<string, unknown>[];
  assert.deepEqual(crumbs.map((c) => [c.position, c.name, c.item]), [
    [1, 'Início', 'https://acme.test/'],
    [2, 'Blog', 'https://acme.test/blog/'],
    [3, 'Um artigo', 'https://acme.test/blog/a/'],
  ]);
  assert.deepEqual(graph[2].breadcrumb, { '@id': 'https://acme.test/blog/a/#breadcrumb' });
});

test('the home page has no breadcrumb', () => {
  const graph = nodes(pageGraph({ ...page, url: 'https://acme.test/' }, undefined, home));
  assert.ok(!graph.some((n) => n['@type'] === 'BreadcrumbList'));
  assert.equal(graph[2].breadcrumb, undefined);
});

test('an Artigo is a BlogPosting of its page, written by a Person who works for the company', () => {
  const post = data(blogPosting(page, { published: new Date('2026-10-01'), author: 'Maria Silva', section: 'Guias' }));
  assert.equal(post.headline, 'Um artigo');
  assert.deepEqual(post.mainEntityOfPage, { '@id': 'https://acme.test/blog/a/#webpage' });
  assert.equal(post.datePublished, '2026-10-01T00:00:00.000Z');
  assert.equal(post.dateModified, '2026-10-16T11:00:00.000Z');
  assert.deepEqual(post.author, { '@type': 'Person', name: 'Maria Silva', worksFor: { '@id': 'https://acme.test/#organization' } });
});

test('an author without known profiles gets only a name', () => {
  assert.equal(data(person(site, 'Alguém')).sameAs, undefined);
});

test('a Página de ajuda is a TechArticle by the company', () => {
  assert.deepEqual(data(techArticle(page)).author, { '@id': 'https://acme.test/#organization' });
});

test('a service lists its Planos as BRL offers per period, and one priced on request has none', () => {
  const s = data(service(page, [{ name: '10 GB', price: 59.7, months: 3 }]));
  const [offer] = s.offers as Record<string, Record<string, unknown>>[];
  assert.equal(offer.price, 59.7);
  assert.equal(offer.priceCurrency, 'BRL');
  assert.deepEqual(offer.priceSpecification.referenceQuantity, { '@type': 'QuantitativeValue', value: 3, unitCode: 'MON' });
  assert.equal(data(service(page)).offers, undefined);
});

test('a price paid once is an offer with no period', () => {
  const [offer] = data(service(page, [{ name: 'Site institucional', price: 1900 }])).offers as Record<string, unknown>[];
  assert.equal(offer.price, 1900);
  assert.equal(offer.priceSpecification, undefined);
});

test('the JSON-LD text cannot close its script tag', () => {
  const text = jsonLd(pageGraph({ ...page, name: '</script><script>alert(1)</script>' }, [], home));
  assert.ok(!text.includes('<'));
  assert.equal(nodes(JSON.parse(text))[2].name, '</script><script>alert(1)</script>');
});

test('an Organization without an address, profiles or phone leaves them out', () => {
  const [org] = nodes(pageGraph({ ...page, company: { ...page.company, address: {}, profiles: [], telephone: undefined } }, [], home));
  assert.equal(org.address, undefined);
  assert.equal(org.sameAs, undefined);
  assert.equal(org.telephone, undefined);
  assert.equal((org.contactPoint as Record<string, unknown>).telephone, undefined);
});

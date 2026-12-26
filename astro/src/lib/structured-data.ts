// schema.org structured data (JSON-LD) of a page, as one @graph whose nodes
// point at each other by @id (docs/adr/0010-seo-tags-built-in-code-with-cms-overrides.md).
// Every page has the Organization, the WebSite, its WebPage and, below home, a
// BreadcrumbList; a page may add its main entity (an Artigo, a Página de ajuda,
// a service). Everything is derived from data the site already has.
import type { BlogPosting, BreadcrumbList, Graph, Offer, Organization, Person, Service, TechArticle, Thing, WebPage, WebSite } from 'schema-dts';
import registry from '../data/images.json' with { type: 'json' };
import { imageBaseUrl } from './bucket.ts';
import { authors } from '../data/authors.ts';
import { localeInfo, locales, type Locale } from '../i18n/locales.ts';

/** What every builder needs to know about the page it describes. */
/** The Dados da empresa, from src/data/site.ts (edited in the CMS). */
export interface CompanyInfo {
  name: string;
  legalName: string;
  /** CNPJ or CPF. */
  taxId: string;
  email: string;
  /** With + and the country code; left out when the company has no phone. */
  telephone?: string;
  /** Empty parts are left out. The company's address, not a service area. */
  address: { street?: string; locality?: string; region?: string; postalCode?: string };
  /** The company's own profiles elsewhere (sameAs). */
  profiles: string[];
}

export interface PageInfo {
  site: URL;
  company: CompanyInfo;
  /** Canonical URL. */
  url: string;
  locale: Locale;
  /** The page's own name, without the brand: an Artigo's title, a service's name. */
  name: string;
  description: string;
  /** Share image URL. */
  image?: string;
  /** Last change of the page's content (git date of its entry file). */
  modified?: Date;
}

/** One step of a breadcrumb, with an absolute URL. */
export interface Crumb {
  name: string;
  url: string;
}

const ref = (id: string) => ({ '@id': id });
const organizationId = (site: URL) => new URL('/#organization', site).href;
const websiteId = (site: URL) => new URL('/#website', site).href;
const webPageId = (page: PageInfo) => `${page.url}#webpage`;
const languages = locales.map((l) => localeInfo[l].htmlLang);

export function organization(site: URL, company: CompanyInfo): Organization {
  const { street, locality, region, postalCode } = company.address;
  const hasAddress = street || locality || region || postalCode;
  return {
    '@type': 'Organization',
    '@id': organizationId(site),
    name: company.name,
    legalName: company.legalName,
    taxID: company.taxId,
    url: site.href,
    // Once brand/logo.png is in the image registry.
    ...('brand/logo.png' in registry.images && { logo: new URL('brand/logo.png', imageBaseUrl).href }),
    email: company.email,
    ...(company.telephone && { telephone: company.telephone }),
    ...(hasAddress && {
      address: {
        '@type': 'PostalAddress',
        ...(street && { streetAddress: street }),
        ...(locality && { addressLocality: locality }),
        ...(region && { addressRegion: region }),
        ...(postalCode && { postalCode }),
        addressCountry: 'BR',
      },
    }),
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: company.email,
      ...(company.telephone && { telephone: company.telephone }),
      availableLanguage: languages,
    },
    knowsLanguage: languages,
    ...(company.profiles.length && { sameAs: company.profiles }),
  };
}

export function website(site: URL, company: CompanyInfo): WebSite {
  return {
    '@type': 'WebSite',
    '@id': websiteId(site),
    url: site.href,
    name: company.name,
    inLanguage: languages,
    publisher: ref(organizationId(site)),
  };
}

export function webPage(page: PageInfo, hasBreadcrumb: boolean): WebPage {
  return {
    '@type': 'WebPage',
    '@id': webPageId(page),
    url: page.url,
    name: page.name,
    description: page.description,
    inLanguage: localeInfo[page.locale].htmlLang,
    isPartOf: ref(websiteId(page.site)),
    ...(page.image && { primaryImageOfPage: { '@type': 'ImageObject', url: page.image } }),
    ...(page.modified && { dateModified: page.modified.toISOString() }),
    ...(hasBreadcrumb && { breadcrumb: ref(`${page.url}#breadcrumb`) }),
  };
}

export function breadcrumbList(page: PageInfo, crumbs: Crumb[]): BreadcrumbList {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${page.url}#breadcrumb`,
    itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url })),
  };
}

/** An Artigo's author: their profiles come from data/authors.ts, and an unknown name gets none. */
export function person(site: URL, name: string): Person {
  const profiles = authors[name]?.profiles;
  return { '@type': 'Person', name, worksFor: ref(organizationId(site)), ...(profiles && { sameAs: profiles }) };
}

const articleOf = (page: PageInfo) => ({
  '@id': `${page.url}#article`,
  headline: page.name,
  description: page.description,
  inLanguage: localeInfo[page.locale].htmlLang,
  mainEntityOfPage: ref(webPageId(page)),
  publisher: ref(organizationId(page.site)),
  ...(page.image && { image: page.image }),
  ...(page.modified && { dateModified: page.modified.toISOString() }),
});

/** An Artigo. */
export function blogPosting(page: PageInfo, post: { published: Date; author: string; section: string }): BlogPosting {
  return {
    '@type': 'BlogPosting',
    ...articleOf(page),
    datePublished: post.published.toISOString(),
    author: person(page.site, post.author),
    articleSection: post.section,
  };
}

/** A Página de ajuda. */
export function techArticle(page: PageInfo): TechArticle {
  return { '@type': 'TechArticle', ...articleOf(page), author: ref(organizationId(page.site)) };
}

/** One Plano of a service, priced in BRL per the given number of months. */
export interface PlanPrice {
  name: string;
  price: number;
  /** Months the price pays for; left out for a price paid once. */
  months?: number;
}

/** A service page. A service priced on request has no plans. */
export function service(page: PageInfo, plans: PlanPrice[] = []): Service {
  const offers: Offer[] = plans.map((plan) => ({
    '@type': 'Offer',
    name: plan.name,
    price: plan.price,
    priceCurrency: 'BRL',
    ...(plan.months && {
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: plan.price,
        priceCurrency: 'BRL',
        referenceQuantity: { '@type': 'QuantitativeValue', value: plan.months, unitCode: 'MON' },
      },
    }),
  }));
  return {
    '@type': 'Service',
    '@id': `${page.url}#service`,
    name: page.name,
    description: page.description,
    url: page.url,
    provider: ref(organizationId(page.site)),
    ...(offers.length && { offers }),
  };
}

/**
 * The whole graph of a page. crumbs are the steps above the page, home
 * excluded; the home page itself passes none and gets no breadcrumb.
 */
export function pageGraph(page: PageInfo, crumbs: Crumb[] | undefined, home: Crumb, entity?: Thing): Graph {
  const trail = crumbs && [home, ...crumbs, { name: page.name, url: page.url }];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organization(page.site, page.company),
      website(page.site, page.company),
      webPage(page, !!trail),
      ...(trail ? [breadcrumbList(page, trail)] : []),
      ...(entity ? [entity] : []),
    ],
  };
}

/** The graph as the text of a <script type="application/ld+json">. Escapes "<" so no value can close the script. */
export const jsonLd = (graph: Graph) => JSON.stringify(graph).replace(/</g, '\\u003c');

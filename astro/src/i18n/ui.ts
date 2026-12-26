// UI strings: interface text of the shared layouts and components, per Locale,
// grouped by where it is used. Changed by a developer, not in the CMS. Page
// copy lives in src/content/pages/<locale>/ and is edited in the CMS
// (docs/adr/0007-page-copy-out-of-astro-files.md). English names of domain
// terms follow GLOSSARY.md.
//
// Every Locale the template knows has its strings here, so turning one on in
// site.config.ts needs no new strings.
import type { Locale } from './locales.ts';

const pt = {
  layout: {
    skipToContent: 'Pular para o conteúdo',
    rssTitle: (brand: string) => `Artigos de ${brand}`,
  },
  nav: {
    home: 'Início',
    main: 'Principal',
    services: 'Serviços',
    blog: 'Blog',
    helpCenter: 'Central de ajuda',
    contact: 'Contato',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    language: 'Idioma',
  },
  whatsapp: {
    cta: 'Falar no WhatsApp',
    hello: 'Olá! Vim pelo site.',
    articleQuestion: (title: string) => `Olá! Li o artigo "${title}" e tenho uma dúvida.`,
    helpQuestion: (title: string) => `Olá! Li a página "${title}" da central de ajuda e ainda preciso de ajuda.`,
    searchMiss: (query: string) => `Olá! Procurei por "${query}" no site e não encontrei.`,
  },
  footer: {
    support: 'Atendimento',
    company: 'Institucional',
    policies: 'Políticas',
    privacy: 'Política de privacidade',
  },
  /** Labels of the Dados da empresa. */
  company: { phone: 'Telefone', mobile: 'Celular', address: 'Endereço', maps: 'Ver no mapa' },
  cta: {
    title: 'Vamos conversar?',
    text: 'Conte o que você precisa e responderemos o quanto antes.',
    questionTitle: 'Ficou com alguma dúvida?',
    questionText: 'Fale com a gente e responderemos o quanto antes.',
  },
  breadcrumb: 'Você está em',
  onThisPage: 'Nesta página',
  search: {
    title: 'Busca',
    description: 'Busque em todas as páginas do site.',
    label: 'Buscar no site',
    placeholder: 'Buscar no site',
    close: 'Fechar a busca',
    results: 'Resultados da busca',
    noscript: {
      before: 'A busca precisa de JavaScript ativado no navegador. Você também pode navegar pela',
      and: 'e pelo',
      or: 'ou',
      contact: 'falar com a gente',
    },
    // Read by the browser script (SearchPanel), so plain strings with {placeholders}.
    client: {
      none: 'Nenhum resultado para «{query}».',
      one: '1 página encontrada',
      many: '{count} páginas encontradas',
      loading: 'Carregando…',
      failed: 'Não foi possível carregar a busca. Verifique sua conexão e tente de novo.',
    },
    kinds: { help: 'Ajuda', service: 'Serviço', policy: 'Política', artigo: 'Artigo' },
  },
  docs: {
    title: 'Central de ajuda',
    description: 'Guias passo a passo para usar nossos produtos e serviços e resolver problemas comuns.',
    intro: 'Guias passo a passo para usar nossos produtos e serviços e resolver problemas comuns.',
    empty: 'Ainda não há páginas de ajuda. Enquanto isso, fale com a gente.',
    seeAll: 'Ver todos os artigos',
    browse: 'Navegar na central de ajuda',
    previous: 'Anterior',
    next: 'Próximo',
    pager: 'Outros artigos',
    supportTitle: 'Não resolveu?',
    supportText: 'Fale com a gente pelo e-mail',
  },
  callout: { tip: 'Dica', info: 'Importante', warning: 'Atenção' },
  policies: {
    title: 'Políticas',
    description: 'Política de privacidade e demais políticas do site.',
    heroTitle: 'As regras, num lugar só.',
    intro: 'Como tratamos seus dados e as condições de uso do site.',
    updated: 'Última atualização:',
    others: 'Outras políticas',
    // Shown on Políticas of every Locale but the default; unused in the default.
    translationNotice: '',
    readOriginal: '',
  },
  blog: {
    updated: 'Atualizado em',
    description: 'Novidades, guias e dicas.',
    intro: 'Novidades, guias e dicas.',
    empty: 'Ainda não há artigos publicados.',
    continueReading: 'Continue lendo',
    categories: {
      news: 'Novidades',
      guides: 'Guias',
    },
  },
};

export type UiStrings = typeof pt;

const en: UiStrings = {
  layout: {
    skipToContent: 'Skip to content',
    rssTitle: (brand) => `${brand} Articles`,
  },
  nav: {
    home: 'Home',
    main: 'Main',
    services: 'Services',
    blog: 'Blog',
    helpCenter: 'Help Center',
    contact: 'Contact',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    language: 'Language',
  },
  whatsapp: {
    cta: 'Chat on WhatsApp',
    hello: 'Hi! I found you through your website.',
    articleQuestion: (title) => `Hi! I read the article "${title}" and I have a question.`,
    helpQuestion: (title) => `Hi! I read the Help Center page "${title}" and I still need help.`,
    searchMiss: (query) => `Hi! I searched for "${query}" on your website and couldn't find it.`,
  },
  footer: {
    support: 'Support',
    company: 'Company',
    policies: 'Policies',
    privacy: 'Privacy Policy',
  },
  company: { phone: 'Phone', mobile: 'Mobile', address: 'Address', maps: 'View on map' },
  cta: {
    title: "Let's talk?",
    text: "Tell us what you need and we'll get back to you soon.",
    questionTitle: 'Still have a question?',
    questionText: "Get in touch and we'll get back to you soon.",
  },
  breadcrumb: 'You are here',
  onThisPage: 'On this page',
  search: {
    title: 'Search',
    description: 'Search every page of the site.',
    label: 'Search the site',
    placeholder: 'Search the site',
    close: 'Close search',
    results: 'Search results',
    noscript: {
      before: 'Search needs JavaScript turned on in your browser. You can also browse the',
      and: 'and the',
      or: 'or',
      contact: 'get in touch',
    },
    client: {
      none: 'No results for “{query}”.',
      one: '1 page found',
      many: '{count} pages found',
      loading: 'Loading…',
      failed: "Search couldn't load. Check your connection and try again.",
    },
    kinds: { help: 'Help', service: 'Service', policy: 'Policy', artigo: 'Article' },
  },
  docs: {
    title: 'Help Center',
    description: 'Step-by-step guides to use our products and services and fix common problems.',
    intro: 'Step-by-step guides to use our products and services and fix common problems.',
    empty: 'There are no help pages yet. In the meantime, get in touch.',
    seeAll: 'See all pages',
    browse: 'Browse the Help Center',
    previous: 'Previous',
    next: 'Next',
    pager: 'More help pages',
    supportTitle: "Didn't solve it?",
    supportText: 'Write to us at',
  },
  callout: { tip: 'Tip', info: 'Important', warning: 'Warning' },
  policies: {
    title: 'Policies',
    description: 'Privacy Policy and the other policies of this site.',
    heroTitle: 'The rules, all in one place.',
    intro: 'How we handle your data and the terms of use of this site.',
    updated: 'Last updated:',
    others: 'Other policies',
    translationNotice:
      'This English version is a translation provided for convenience. The Portuguese version is the one that governs, and it prevails if the two differ.',
    readOriginal: 'Read the Portuguese version',
  },
  blog: {
    updated: 'Updated',
    description: 'News, guides and tips.',
    intro: 'News, guides and tips.',
    empty: 'No articles have been published yet.',
    continueReading: 'Keep reading',
    categories: {
      news: 'News',
      guides: 'Guides',
    },
  },
};

const strings = { pt, en };

export const ui: Record<Locale, UiStrings> = strings;

export type Category = keyof UiStrings['blog']['categories'];

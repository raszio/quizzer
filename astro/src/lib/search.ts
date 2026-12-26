// Busca: the index format (built by src/pages/search-index.json.ts) and the
// in-browser search over it. See docs/adr/0003-client-side-search-with-minisearch.md.
import MiniSearch, { type SearchResult } from 'minisearch';
import { escapeHtml } from './html';
import type { Locale } from '../i18n/locales';
import type { KnownLocale } from '../../site.config';

export type SearchKind = 'help' | 'section' | 'service' | 'policy' | 'artigo';

export interface SearchPage {
  url: string;
  title: string;
  /** Where the result comes from, in the index's Locale: "Ajuda › E-mail", "Artigo · LGPD", "Serviço", "Política". */
  label: string;
  kind: SearchKind;
  description: string;
}

/** One heading section of a page. The intro (text before the first heading) has no anchor. */
export interface SearchSection {
  page: number;
  anchor?: string;
  heading?: string;
  text: string;
}

export interface SearchIndex {
  locale: Locale;
  pages: SearchPage[];
  sections: SearchSection[];
}

export interface PageHit {
  page: SearchPage;
  /** Highlighted HTML around the first match in the intro, or the plain description. */
  excerpt: string;
  /** Up to 3 matching heading sections. */
  subs: { url: string; heading: string; excerpt: string }[];
}

// Páginas de ajuda, Seções and service pages answer "how do I" questions with
// current information; many Artigos are years old.
const kindBoost: Record<SearchKind, number> = { help: 1.5, section: 1.5, service: 1.5, policy: 1, artigo: 1 };

const stopWords: Record<KnownLocale, Set<string>> = {
  pt: new Set('a o as os ao aos à às de da do das dos e é em no na nos nas um uma uns umas para pra por pelo pela com sem que se como meu minha seu sua eu'.split(' ')),
  en: new Set('a an the and or of to in on at for from with by is are be it its my your our i we you me do does how what'.split(' ')),
};

const fold = (term: string) => term.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function createSearch(data: SearchIndex) {
  /** Lowercase, accents removed, stop words dropped: "Configuração" and "configuracao" match. */
  const processTerm = (term: string) => {
    const folded = fold(term);
    return stopWords[data.locale].has(folded) ? null : folded;
  };

  const docs = data.sections.map((s, id) => ({ id, title: data.pages[s.page].title, heading: s.heading, text: s.text, kind: data.pages[s.page].kind }));

  // Every indexed word. Typo tolerance only kicks in for a word the site never
  // uses, so "gmal" finds Gmail but "gmail" does not also match every "mail".
  const tokenize = MiniSearch.getDefault('tokenize') as (text: string) => string[];
  const vocabulary = new Set(docs.flatMap((d) => tokenize(`${d.title} ${d.heading ?? ''} ${d.text}`).map(processTerm)));
  const words = [...vocabulary].filter((w): w is string => !!w);
  const isLast = (i: number, terms: string[]) => i === terms.length - 1;
  const known = (term: string, i: number, terms: string[]) =>
    isLast(i, terms) ? words.some((w) => w.startsWith(term)) : vocabulary.has(term);

  const mini = new MiniSearch<(typeof docs)[number]>({
    fields: ['title', 'heading', 'text'],
    storeFields: ['kind'],
    processTerm,
    searchOptions: {
      boost: { heading: 3, title: 2 },
      combineWith: 'OR',
      // Prefix match only for the word being typed.
      prefix: (_term, i, terms) => isLast(i, terms),
      fuzzy: (term, i, terms) => (term.length > 3 && !known(term, i, terms) ? 0.2 : false),
      boostDocument: (_id, _term, stored) => kindBoost[stored?.kind as SearchKind] ?? 1,
    },
  });
  mini.addAll(docs);

  /**
   * Results grouped by page. Pages with more of the words come first, wherever
   * in the page they are; then the best score. Pages with only some of the
   * words are still listed, since without stemming "configurar" misses
   * "configuramos".
   */
  return function search(query: string): PageHit[] {
    const groups = new Map<number, { hits: SearchResult[]; terms: Set<string> }>();
    for (const r of mini.search(query)) {
      const page = data.sections[r.id].page;
      const group = groups.get(page) ?? { hits: [], terms: new Set() };
      group.hits.push(r);
      r.queryTerms.forEach((t) => group.terms.add(t));
      groups.set(page, group);
    }
    // Map order is best score first, and sort() is stable.
    const ranked = [...groups].sort(([, a], [, b]) => b.terms.size - a.terms.size);

    return ranked.map(([pageIndex, { hits }]) => {
      const page = data.pages[pageIndex];
      const intro = hits.find((h) => !data.sections[h.id].anchor);
      const subs = hits
        .filter((h) => data.sections[h.id].anchor)
        .slice(0, 3)
        .map((h) => {
          const s = data.sections[h.id];
          return { url: `${page.url}#${s.anchor}`, heading: escapeHtml(s.heading ?? ''), excerpt: excerpt(s.text, h.terms) };
        });
      return { page, excerpt: intro ? excerpt(data.sections[intro.id].text, intro.terms) : escapeHtml(page.description), subs };
    });
  };
}

export type Search = ReturnType<typeof createSearch>;

// Matches a folded term in the original text, with or without accents.
const accented: Record<string, string> = { a: '[aàáâãä]', e: '[eèéêë]', i: '[iìíîï]', o: '[oòóôõö]', u: '[uùúûü]', c: '[cç]', n: '[nñ]' };
const termPattern = (term: string) =>
  [...term].map((ch) => accented[ch] ?? ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');

/** About 160 characters around the first match, HTML-escaped, matches in <mark>. */
function excerpt(text: string, terms: string[], length = 160) {
  const words = terms.map(termPattern).sort((a, b) => b.length - a.length);
  if (!words.length) return escapeHtml(text.slice(0, length));
  const match = new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
  const at = text.search(match);
  const start = at < 0 ? 0 : Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 40)) + 1);
  const end = Math.min(text.length, start + length);
  // split() with a capture group alternates plain text and matches.
  const parts = text.slice(start, end).split(new RegExp(`(${match.source})`, 'giu'));
  const marked = parts.map((p, i) => (i % 2 ? `<mark>${escapeHtml(p)}</mark>` : escapeHtml(p))).join('');
  return `${start > 0 ? '… ' : ''}${marked}${end < text.length ? ' …' : ''}`;
}

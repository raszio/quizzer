// The Busca index of one Locale: every Página de ajuda, Seção, the services
// page, every Política and published Artigo, split into heading sections (see
// src/lib/search.ts). Served at /search-index.json and /<locale>/search-index.json.
import { render, type CollectionEntry } from 'astro:content';
import { getPosts, postUrl } from '../data/blog';
import { docUrl, flatDocs, getDocsNav, sectionOf } from '../data/docs';
import { getPolicies, policyUrl } from '../data/policies';
import { pageCopy } from '../data/pages';
import { localized, type Locale } from '../i18n/locales';
import { ui } from '../i18n/ui';
import type { SearchIndex, SearchPage } from './search';

/** MDX source to searchable text: no imports, components, images, URLs or markup. */
function plainText(mdx: string) {
  return mdx
    .replace(/^(import|export)\s.*$/gm, '')
    .replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\{[^{}]*\}/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Components and tags go, but a title="…" attribute is text the reader sees.
    .replace(/<\/?[A-Za-z][^>]*>/g, (tag) => ` ${tag.match(/\btitle="([^"]*)"/)?.[1] ?? ''} `)
    .replace(/^\s*(```.*|>|[-*+]|\d+\.)\s?/gm, '')
    .replace(/\*+|`+|\b_+|_+\b/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Splits an entry at its H2/H3 headings, using Astro's heading slugs as anchors. */
async function sectionsOf(entry: CollectionEntry<'blog' | 'docs' | 'policies'>, page: number, description: string) {
  const { headings } = await render(entry);
  const parts: { heading?: (typeof headings)[number]; lines: string[] }[] = [{ lines: [description] }];
  let fence = false;
  let next = 0;
  for (const line of (entry.body ?? '').split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence;
    const depth = !fence && line.match(/^(#{1,6})\s/)?.[1].length;
    if (!depth) {
      parts.at(-1)!.lines.push(line);
      continue;
    }
    const heading = headings[next++];
    if (heading?.depth !== depth) throw new Error(`search index: headings of "${entry.id}" do not match its rendered headings`);
    if (depth === 2 || depth === 3) parts.push({ heading, lines: [] });
  }
  if (next !== headings.length) throw new Error(`search index: headings of "${entry.id}" do not match its rendered headings`);

  return parts
    .map(({ heading, lines }) => ({ page, anchor: heading?.slug, heading: heading?.text, text: plainText(lines.join('\n')) }))
    .filter((s) => s.text || s.heading);
}

export async function buildSearchIndex(locale: Locale): Promise<Response> {
  const index: SearchIndex = { locale, pages: [], sections: [] };
  const addPage = (page: SearchPage) => index.pages.push(page) - 1;
  const t = ui[locale];
  const kinds = t.search.kinds;

  const nav = await getDocsNav(locale);
  for (const section of nav.filter((s) => s.items.length)) {
    const page = addPage({ url: section.url, title: section.label, label: kinds.help, kind: 'section', description: section.description });
    index.sections.push({ page, text: section.description });
  }
  for (const doc of flatDocs(nav)) {
    const section = nav.find((s) => s.id === sectionOf(doc))!;
    const { title, description } = doc.data;
    const page = addPage({ url: docUrl(doc), title, label: `${kinds.help} › ${section.label}`, kind: 'help', description });
    index.sections.push(...(await sectionsOf(doc, page, description)));
  }
  // The services page, from its Page copy: one section per service.
  const services = await pageCopy('servicesPage', locale);
  const servicesUrl = localized('/services/', locale);
  const servicesPage = addPage({ url: servicesUrl, title: services.title, label: kinds.service, kind: 'service', description: services.description });
  index.sections.push({ page: servicesPage, text: `${services.description} ${services.hero.intro}` });
  for (const item of services.items) {
    index.sections.push({ page: servicesPage, heading: item.title, text: [item.text, ...item.points].join(' ') });
  }
  for (const policy of await getPolicies(locale)) {
    const { title, description } = policy.data;
    const page = addPage({ url: policyUrl(policy), title, label: kinds.policy, kind: 'policy', description });
    index.sections.push(...(await sectionsOf(policy, page, description)));
  }
  for (const post of await getPosts(locale)) {
    const { title, description, category } = post.data;
    const page = addPage({ url: postUrl(post), title, label: `${kinds.artigo} · ${t.blog.categories[category]}`, kind: 'artigo', description });
    index.sections.push(...(await sectionsOf(post, page, description)));
  }

  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
}

// Help center structure: Seções (the folder after the Locale under
// src/content/docs) and the sidebar groups inside each one, in display order.
import { getCollection, type CollectionEntry } from 'astro:content';
import { z } from 'astro/zod';
import sectionData from './docs-sections.json';
import type { IconName } from '../lib/icons';
import { icon, localizedText } from '../lib/schemas';
import { inSiteLocale, localeInfo, localized, splitEntryId, type Locale } from '../i18n/locales';

// Edited in the CMS (docs-sections.json); parsed on load, so a bad value fails the build.
// Groups are a list of their own, each naming its Seção, so the CMS can offer them in the
// Group field of a Página de ajuda.
const data = z
  .object({
    sections: z.array(
      z.object({
        /** Folder name under src/content/docs/<locale>/ and URL segment. */
        id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        label: localizedText,
        description: localizedText,
        icon,
      }),
    ),
    /** In sidebar order. Ids are used in the docs' `group` frontmatter and are unique across Seções. */
    groups: z.array(z.object({ id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), section: z.string(), label: localizedText })),
  })
  .superRefine(({ sections, groups }, ctx) => {
    const ids = new Set<string>();
    for (const group of groups) {
      if (ids.has(group.id)) ctx.addIssue({ code: 'custom', message: `group "${group.id}" is listed twice` });
      if (!sections.some((s) => s.id === group.section)) ctx.addIssue({ code: 'custom', message: `group "${group.id}" names unknown Seção "${group.section}"` });
      ids.add(group.id);
    }
  })
  .parse(sectionData);
const sections = data.sections.map((section) => ({ ...section, groups: data.groups.filter((g) => g.section === section.id) }));

export type Doc = CollectionEntry<'docs'>;

/** A section in one Locale. */
export interface DocSection {
  id: string;
  url: string;
  label: string;
  description: string;
  icon: IconName;
}

export interface SectionNav extends DocSection {
  /** Docs grouped for the sidebar; label is undefined for docs outside a group. */
  items: { label?: string; docs: Doc[] }[];
}

export function docUrl(doc: Doc) {
  const { locale, slug } = splitEntryId(doc.id);
  return localized(`/docs/${slug}/`, locale);
}

/** Id of the section a doc belongs to. */
export const sectionOf = (doc: Doc) => splitEntryId(doc.id).slug.split('/')[0];

// Every section with its docs of the given Locale, in sidebar order. Fails the
// build on a doc in an unknown section or group, so a typo never hides a page.
export async function getDocsNav(locale: Locale): Promise<SectionNav[]> {
  const docs = await getCollection('docs', (d) => inSiteLocale(d) && splitEntryId(d.id).locale === locale);
  for (const doc of docs) {
    const section = sections.find((s) => s.id === sectionOf(doc));
    if (!section) throw new Error(`docs: "${doc.id}" is not in a known Seção (src/data/docs-sections.json, edited in the CMS)`);
    if (doc.data.group && !section.groups.some((g) => g.id === doc.data.group)) {
      throw new Error(`docs: "${doc.id}" has group "${doc.data.group}", which is not a group of its Seção (src/data/docs-sections.json)`);
    }
  }

  return sections.map((section) => {
    const own = docs
      .filter((d) => sectionOf(d) === section.id)
      .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title, localeInfo[locale].htmlLang));
    const groups = [undefined, ...section.groups];
    const items = groups
      .map((group) => ({ label: group?.label[locale], docs: own.filter((d) => d.data.group === group?.id) }))
      .filter((g) => g.docs.length);
    return {
      id: section.id,
      url: localized(`/docs/${section.id}/`, locale),
      label: section.label[locale],
      description: section.description[locale],
      icon: section.icon,
      items,
    };
  });
}

/** Docs of the whole help center in reading order, for previous/next links. */
export const flatDocs = (nav: SectionNav[]) => nav.flatMap((s) => s.items.flatMap((g) => g.docs));

/** Paths of the doc pages of a Locale, with the previous and next doc in reading order. */
export async function docPaths(locale: Locale) {
  const docs = flatDocs(await getDocsNav(locale));
  return docs.map((doc, i) => ({
    params: { slug: splitEntryId(doc.id).slug },
    props: { doc, prev: docs[i - 1], next: docs[i + 1] },
  }));
}

/** Paths of the section pages of a Locale. Sections without docs get no page. */
export async function sectionPaths(locale: Locale) {
  const nav = await getDocsNav(locale);
  return nav.filter((s) => s.items.length).map((section) => ({ params: { section: section.id }, props: { section } }));
}

import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { pageCollections } from './content/page-copy';
import { metaDescription, seo } from './lib/schemas';

// Every collection has one folder per Locale (src/content/<collection>/<locale>/),
// and every entry exists in every Locale (docs/adr/0004-full-locale-parity-enforced-at-build.md).

// Help center articles. The path after the Locale is the URL:
// src/content/docs/pt/email/gmail.mdx is served at /docs/email/gmail/. The
// folder after the Locale is the section (see src/data/docs.ts).
const docs = defineCollection({
  loader: glob({ base: './src/content/docs', pattern: '**/*.mdx' }),
  schema: z.object({
    title: z.string(),
    description: metaDescription,
    /** Sidebar group inside the section; must be the id of one of the section's groups. */
    group: z.string().optional(),
    /** Position inside the group, lowest first. */
    order: z.number().default(100),
    seo,
  }),
});

// Blog posts. The file name is the slug, in the post's own language:
// src/content/blog/pt/meu-artigo.mdx is served at /blog/meu-artigo/. Every
// post names its original in the default Locale in translationOf (an original,
// its own slug).
const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '*/*.mdx' }),
  schema: z.object({
    title: z.string(),
    /** Meta description, also shown under the title. */
    description: metaDescription,
    date: z.coerce.date(),
    /** Byline; defaults to the company name. */
    author: z.string().optional(),
    /** Label per Locale in src/i18n/ui.ts (blog.categories). */
    category: z.enum(['news', 'guides']),
    /** Image name or asset bucket URL, also used as og:image. Decorative, so it has no alt text. */
    cover: z.string(),
    /** Kept out of the build, the index and the sitemap. */
    draft: z.boolean().default(false),
    /** Slug of the default-Locale post this one is or translates. Required outside the default Locale. */
    translationOf: z.string().optional(),
    seo,
  }),
});

// Policies (privacy, terms of use, ...). The file name is the
// slug, the same in every Locale: src/content/policies/en/privacy.mdx is served
// at /en/policies/privacy.
const policies = defineCollection({
  loader: glob({ base: './src/content/policies', pattern: '*/*.mdx' }),
  schema: z.object({
    title: z.string(),
    description: metaDescription,
    /** Shown as "Última atualização" / "Last updated", e.g. "novembro de 2026". */
    updated: z.string(),
    /** Position in the index and the sidebar, lowest first. */
    order: z.number().default(100),
    seo,
  }),
});

export const collections = { docs, blog, policies, ...pageCollections };

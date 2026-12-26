// Zod pieces shared by the data the CMS edits (site.json, scripts.json, docs-sections.json, Page copy).
import { z } from 'astro/zod';
import { locales, type Locale } from '../i18n/locales';
import type { IconName } from './icons';

export const text = z.string().min(1);

/** A text written once per Locale, e.g. { pt, en }. Follows `locales`, so a new Locale is required everywhere. */
export const localizedText = z.object(Object.fromEntries(locales.map((l) => [l, text])) as Record<Locale, typeof text>);

/** e.g. lucide:mail (https://lucide.dev/icons); an unknown name fails the build in Icon.astro. */
export const icon = z
  .string()
  .regex(/^(lucide|simple-icons):[a-z0-9-]+$/)
  .transform((name) => name as IconName);

/** A meta description: search results cut it at about 160 characters. */
export const metaDescription = text.max(160, 'a description must be at most 160 characters; search results cut the rest');

// Empty CMS fields may be saved as "" or null; both mean "not set".
const unset = (v: unknown) => (v === '' || v === null ? undefined : v);

/**
 * The CMS `seo` field: optional overrides of what a page derives on its own
 * (docs/adr/0010-seo-tags-built-in-code-with-cms-overrides.md).
 */
export const seo = z
  .preprocess(
    unset,
    z.object({
      /** Replaces the page title in <title>; the brand is still added. */
      title: z.preprocess(unset, text.optional()),
      /** Share image: image name or asset bucket URL. */
      image: z.preprocess(unset, z.string().optional()),
      noindex: z.preprocess(unset, z.boolean().optional()),
    }),
  )
  .optional();

export type SeoOverrides = z.infer<typeof seo>;

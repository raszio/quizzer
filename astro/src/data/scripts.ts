// Scripts and the cookie banner, edited in the CMS (scripts.json,
// docs/adr/0009-cms-scripts-with-optional-consent-gating.md). Parsed on load,
// so a bad value fails the build.
import { z } from 'astro/zod';
import { localizedText, text } from '../lib/schemas';
import { categories, placements, unbalancedTags, type Category } from '../lib/scripts';
import data from './scripts.json';

const blankToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);

const script = z
  .object({
    name: text,
    placement: z.enum(placements),
    mode: z.enum(['always', 'consent']),
    category: z.preprocess(blankToUndefined, z.enum(categories).optional()),
    code: text,
  })
  .superRefine((s, ctx) => {
    if (s.mode === 'consent' && !s.category) ctx.addIssue({ code: 'custom', message: `Script "${s.name}": waits for consent but has no category` });
    const broken = unbalancedTags(s.code);
    if (broken.length) ctx.addIssue({ code: 'custom', message: `Script "${s.name}": unclosed or extra ${broken.map((t) => `<${t}>`).join(', ')}` });
  });

const category = z.object({ title: localizedText, text: localizedText });

const parsed = z
  .object({
    banner: z.object({
      enabled: z.boolean(),
      title: localizedText,
      text: localizedText,
      acceptAll: localizedText,
      rejectAll: localizedText,
      customize: localizedText,
      save: localizedText,
      close: localizedText,
      privacyLink: localizedText,
      preferences: localizedText,
      alwaysOn: localizedText,
      necessary: category,
      analytics: category,
      marketing: category,
    }),
    scripts: z.array(script),
  })
  .parse(data);

export const scripts = parsed.scripts;

/** Categories with at least one Script waiting for consent, in a fixed order. */
export const categoriesInUse: Category[] = categories.filter((c) => scripts.some((s) => s.mode === 'consent' && s.category === c));

const { enabled, ...copy } = parsed.banner;
export const bannerCopy = copy;

/** The banner (and the footer link to it) shows only when it is on and has something to ask. */
export const bannerActive = enabled && categoriesInUse.length > 0;

if (!enabled && categoriesInUse.length) {
  console.warn('[scripts] The cookie banner is off, so the Scripts that wait for consent never run.');
}

// Page copy: the text of each marketing page, one JSON file per page and Locale
// under src/content/pages/<locale>/, edited in the CMS
// (docs/adr/0007-page-copy-out-of-astro-files.md). Layout and links stay in
// the views (src/views); copy can name facts kept elsewhere, such as a price,
// with {tokens} that the view fills (lib/fill.ts).
import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { icon, metaDescription, seo, text } from '../lib/schemas';

const card = z.object({ title: text, text });
const iconCard = card.extend({ icon });
/** link.href is a site path without the Locale prefix, e.g. /policies/privacy/. */
const faq = z.array(z.object({ q: text, a: text, link: z.object({ href: z.string().regex(/^\/[a-z0-9/-]*$/), text }).optional() }));
const cta = z.object({ title: text, text: text.optional(), message: text.optional() });

/** One collection per page; entry ids are "<locale>/<page>". */
const page = <T extends z.ZodRawShape>(name: string, shape: T) =>
  defineCollection({ loader: glob({ base: './src/content/pages', pattern: `*/${name}.json` }), schema: z.object({ ...shape, seo }) });

export const pageCollections = {
  homePage: page('home', {
    description: metaDescription,
    /** primary leads to /contact/, secondary to /services/. */
    hero: z.object({ title: text, intro: text, primary: text, secondary: text }),
    badges: z.array(text),
    features: z.object({ title: text, intro: text, items: z.array(iconCard) }),
    steps: z.object({ title: text, intro: text, items: z.array(card) }),
    cta,
  }),
  servicesPage: page('services', {
    title: text,
    description: metaDescription,
    hero: z.object({ eyebrow: text, title: text, intro: text }),
    items: z.array(iconCard.extend({ points: z.array(text) })),
    faq: z.object({ title: text, items: faq }),
    cta,
  }),
  contactPage: page('contact', {
    title: text,
    description: metaDescription,
    heroTitle: text,
    intro: text,
    email: text,
    hours: text,
    writeTitle: text,
    writeText: text,
    name: text,
    phone: text,
    optional: text,
    service: text,
    /** value is what the team reads in the form inbox, so it stays in the default Locale's language in every Locale. */
    services: z.array(z.object({ value: text, label: text })),
    message: text,
    privacyBefore: text,
    privacyLink: text,
    send: text,
    sending: text,
    error: text,
    errorLink: text,
    sentTitle: text,
    sentText: text,
    again: text,
  }),
  sentPage: page('sent', { title: text, description: text, heading: text, thanks: text, noResend: text, home: text }),
};


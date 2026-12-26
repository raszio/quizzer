// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import mdx from '@astrojs/mdx';

import { bucketFolder, shared, siteConfig } from './site.config.ts';
import localeParity from './integrations/locale-parity.ts';
import adminIndex from './integrations/admin-index.ts';
import seoOutput from './integrations/seo-output.ts';
import placeholders from './integrations/placeholders.ts';

// https://astro.build/config
export default defineConfig({
  site: siteConfig.url,
  // Netlify 301s /page to /page/, so every internal link must end in a slash; the dev server 404s on any that don't.
  trailingSlash: 'always',

  // Old URLs of the site this one replaces go here, e.g. '/contato': '/contact/'.
  redirects: {},

  // Image masters live in the asset bucket (see src/data/images.json).
  // Astro fetches them at build time and emits optimized derivatives.
  image: {
    remotePatterns: [{ protocol: 'https', hostname: new URL(shared.bucket.publicUrl).hostname, pathname: `/${bucketFolder(siteConfig.url)}/**` }],
    layout: 'constrained',
    responsiveStyles: true
  },

  vite: {
    plugins: [tailwindcss()]
  },

  // The Locales come from site.config.ts. The first is unprefixed, the others
  // live under /<locale>/ (src/pages/[locale]/).
  i18n: {
    defaultLocale: siteConfig.locales[0],
    locales: [...siteConfig.locales],
    routing: {
      prefixDefaultLocale: false
    }
  },

  // localeParity fails the build when a page is missing in a Locale
  // (docs/adr/0004-full-locale-parity-enforced-at-build.md). seoOutput checks
  // every page's search tags and writes the sitemap from them, leaving out
  // pages marked noindex (docs/adr/0010-seo-tags-built-in-code-with-cms-overrides.md).
  // placeholders warns while site.config.ts or the Dados da empresa still hold
  // the template's values.
  integrations: [
    mdx(),
    placeholders(),
    localeParity(),
    seoOutput(),
    adminIndex(),
  ]
});

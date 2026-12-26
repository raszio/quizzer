// The settings that change from one client site to the next, in one place.
// Everything else that names the site (the CMS config, the asset bucket
// folder, the sitemap) is derived from here. Edit this file first when you
// start a site from the template (see the setup checklist in README.md).
//
// Plain TypeScript with no imports, so astro.config.mjs, the build scripts and
// node --test can all read it.

/** Every Locale the template has UI strings for. A site turns on a subset in `locales`. */
export const knownLocales = ['pt', 'en'] as const;
export type KnownLocale = (typeof knownLocales)[number];

export const siteConfig = {
  /** The site's public address, with https and no trailing slash. Also names its folder in the asset bucket. */
  url: 'https://example.com',

  /**
   * The Locales the site is built in. The first one is the default: its pages
   * have unprefixed URLs, every other Locale lives under /<locale>/. To add
   * English, write ['pt', 'en'] and translate what the build asks for.
   */
  locales: ['pt'],

  /** The GitHub repository the CMS commits to, as owner/name. */
  repo: 'owner/repository',

  /**
   * Where the contact form posts, e.g. a Basin endpoint (https://usebasin.com/f/…).
   * Empty hides the form; the contact page then shows only the contact details.
   */
  contactForm: '',

  /**
   * Access key ID of this site's IAM user, allowed to read and upload only in
   * this site's folder of the asset bucket (docs/cms/iam-policy.json). Public
   * on purpose: each Editor types the matching secret key into the CMS, and
   * it stays in their browser. Empty: the CMS cannot upload images.
   */
  bucketAccessKeyId: '',
} as const satisfies { url: string; locales: readonly [KnownLocale, ...KnownLocale[]]; repo: string; contactForm: string; bucketAccessKeyId: string };

/**
 * Infrastructure shared by every client site: the asset bucket each site has
 * a folder in, and the Cloudflare Worker that signs Editors in to the CMS.
 * Change only if a site gets its own.
 */
export const shared = {
  /** OAuth worker for Sveltia CMS (sveltia-cms-auth); allow the site's repo in its GitHub OAuth app. */
  cmsAuthUrl: 'https://auth.cms.raszio.com',
  bucket: {
    name: 'rz-sitepublic-useast1-3a87c76a',
    region: 'us-east-1',
    /** Where the bucket is served from. */
    publicUrl: 'https://pubbr.raszio.com',
  },
} as const;

/** "https://www.acme.com.br" → "acme.com.br": the site's folder in the asset bucket. */
export function bucketFolder(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}

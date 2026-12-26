// The CMS config the site serves at /admin/config.yml: the template
// (src/cms/config.yml) with what site.config.ts sets filled in, so a new site
// changes one file, not two. Kept free of Astro imports so it can be tested
// with node --test.
import { parse, stringify } from 'yaml';
import { knownLocales, shared, siteConfig } from '../../site.config.ts';
import { imagePrefix } from '../lib/bucket.ts';

interface Settings {
  url: string;
  repo: string;
  bucketAccessKeyId: string;
  locales: readonly string[];
  /** This site's folder in the asset bucket, e.g. "acme.com.br/assets/img/". */
  imagePrefix: string;
}

const site: Settings = { url: siteConfig.url, repo: siteConfig.repo, bucketAccessKeyId: siteConfig.bucketAccessKeyId, locales: siteConfig.locales, imagePrefix };

type Node = Record<string, unknown>;

/** A field written once per Locale side by side: an object whose fields are all named after Locales. */
const isPerLocale = (fields: unknown): fields is Node[] =>
  Array.isArray(fields) && fields.length > 0 && fields.every((f) => (knownLocales as readonly string[]).includes((f as Node)?.name as string));

/** Keeps only the site's Locales in every per-Locale field, and reads labels in the default Locale. */
function localize(node: unknown, locales: readonly string[], seen = new Set<unknown>()): void {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  if (Array.isArray(node)) {
    for (const item of node) localize(item, locales, seen);
    return;
  }
  const n = node as Node;
  if (isPerLocale(n.fields)) n.fields = n.fields.filter((f) => locales.includes(f.name as string));
  // Summaries and relation labels show a per-Locale field in the default Locale.
  for (const key of ['summary', 'display_fields']) {
    const swap = (v: string) => v.replace(/\.pt\b/g, `.${locales[0]}`);
    if (typeof n[key] === 'string') n[key] = swap(n[key] as string);
    if (Array.isArray(n[key])) n[key] = (n[key] as string[]).map(swap);
  }
  for (const value of Object.values(n)) localize(value, locales, seen);
}

/** The CMS config as data, for the given template text. */
export function cmsConfig(template: string, settings: Settings = site) {
  const config = parse(template);
  config.backend.repo = settings.repo;
  config.backend.base_url = shared.cmsAuthUrl;
  config.site_url = settings.url;
  config.display_url = settings.url;
  Object.assign(config.media_libraries.aws_s3, {
    bucket: shared.bucket.name,
    region: shared.bucket.region,
    access_key_id: settings.bucketAccessKeyId,
    prefix: settings.imagePrefix,
    public_url: shared.bucket.publicUrl,
  });
  config.i18n.locales = [...settings.locales];
  config.i18n.default_locale = settings.locales[0];
  localize(config.collections, settings.locales);
  return config;
}

/** The CMS config as the YAML Sveltia CMS reads. */
export const cmsConfigYaml = (template: string, settings: Settings = site) =>
  `# Generated from src/cms/config.yml and site.config.ts; edit those.\n${stringify(cmsConfig(template, settings), { lineWidth: 0 })}`;

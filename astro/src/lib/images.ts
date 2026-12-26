// Image helpers. Every image the site shows is a master in the asset bucket.
// Images no entry owns are listed in the image registry (src/data/images.json,
// checked by `npm run check:images`) with their alt text; images placed in an
// entry carry their own (docs/adr/0006-cms-uploads-straight-to-asset-bucket.md).
import { inferRemoteSize } from 'astro:assets';
import registry from '../data/images.json';
import { imageBaseUrl } from './bucket';
import type { Locale } from '../i18n/locales';

/** true once the image is in the registry, e.g. hasImage('brand/logo.svg') for the logo. */
export const hasImage = (name: string) => name in registry.images;

export function imageUrl(name: string): string {
  return new URL(name, imageBaseUrl).href;
}

// Alt text in the given Locale. Every Locale is required (npm run check:images),
// so a missing one fails the build instead of showing another language.
export function imageAlt(name: string, locale: Locale): string {
  const entry = (registry.images as Record<string, { alt: Record<string, string | undefined> }>)[name];
  if (!entry) throw new Error(`images: "${name}" is not in src/data/images.json; give it alt text there or where it is used`);
  const alt = entry.alt;
  const text = alt[locale];
  if (text === undefined) throw new Error(`images: "${name}" has no ${locale} alt text in src/data/images.json`);
  return text;
}

// Intrinsic size of the master, fetched once per build.
const sizes = new Map<string, Promise<{ width: number; height: number }>>();
export function imageSize(name: string) {
  if (!sizes.has(name)) sizes.set(name, inferRemoteSize(imageUrl(name)));
  return sizes.get(name)!;
}

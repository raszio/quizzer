// The Share image of a page: a 1200×630 JPEG derivative of a master, cropped
// to fill, so its size is always known (some crawlers reject WebP and AVIF).
import { getImage } from 'astro:assets';
import registry from '../data/images.json';
import { imageUrl } from './images';
import type { Locale } from '../i18n/locales';

export interface ShareImage {
  url: string;
  width: number;
  height: number;
  alt: string;
}

const width = 1200;
const height = 630;

/** Shown when a page has no Share image of its own, once its master is registered in images.json. */
const fallback = 'brand/share.png';

/**
 * The Share image for the given image name, or the default one. alt is the
 * image's registered alt text, or `name` (the page's title) for images placed
 * in an entry, which are decorative there.
 */
export async function shareImage(image: string | undefined, name: string, locale: Locale, site: URL): Promise<ShareImage | undefined> {
  const images = registry.images as Record<string, { alt: Partial<Record<Locale, string>> }>;
  const master = image ?? (fallback in images ? fallback : undefined);
  if (!master) return undefined;
  const derivative = await getImage({ src: imageUrl(master), width, height, fit: 'cover', format: 'jpg' });
  return { url: new URL(derivative.src, site).href, width, height, alt: images[master]?.alt[locale] || name };
}

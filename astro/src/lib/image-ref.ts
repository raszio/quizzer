// How content refers to images (docs/adr/0006-cms-uploads-straight-to-asset-bucket.md).
// Content written by hand uses image names; the CMS stores the master's public
// URL in the asset bucket. Both resolve to the image name. No other URL is
// allowed, so every image the site shows is a master in the bucket.
import { imageBaseUrl as base } from './bucket.ts';

/** "https://<bucket>/<domain>/assets/img/blog/x.webp" or "blog/x.webp" → "blog/x.webp". */
export function imageName(ref: string): string {
  if (ref.startsWith(base)) return ref.slice(base.length);
  if (/^[a-z]+:/i.test(ref) || ref.startsWith('/')) throw new Error(`images: ${ref} is not in the asset bucket (${base})`);
  return ref;
}

/** The Markdown images (`![description](url)`) of an entry body. */
export function bodyImages(body: string): { alt: string; url: string }[] {
  return [...body.matchAll(/!\[([^\]]*)\]\((\S+?)(?:\s+"[^"]*")?\)/g)].map(([, alt, url]) => ({ alt, url }));
}

/** Problems with the Markdown images of an entry body. Run by `npm run check:images`. */
export function bodyImageErrors(body: string): string[] {
  const errors: string[] = [];
  for (const { alt, url } of bodyImages(body)) {
    if (!url.startsWith(base)) errors.push(`image ${url} is not in the asset bucket (upload it in the CMS)`);
    else if (!alt.trim()) errors.push(`image ${url} has no description`);
  }
  return errors;
}

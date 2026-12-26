// Keeps the asset bucket, the image registry (src/data/images.json) and the
// images placed in entries (covers and Markdown images, see
// docs/adr/0006-cms-uploads-straight-to-asset-bucket.md) in sync.
//
// Always:   every registry entry has a valid name and alt text in every Locale,
//           and every registered or placed image is reachable on the CDN.
// With ASSETS_BUCKET_DIR set (path to the mounted <domain>/assets folder of the bucket):
//           every file in the bucket follows the folder/naming rules, and
//           images neither registered nor placed in an entry are reported.
//
// Exits non-zero on errors; warnings never fail the build.
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { locales } from '../src/i18n/locales.ts';
import { imageBaseUrl as baseUrl } from '../src/lib/bucket.ts';
import { parse } from 'yaml';
import { bodyImageErrors, bodyImages } from '../src/lib/image-ref.ts';

const NAME = '[a-z0-9]+(?:-[a-z0-9]+)*';
const IMAGE_EXT = '(?:avif|jpe?g|png|svg|webp)';
// assets/img/<path>. CMS uploads sit straight in img/ (older ones in uploads/).
const IMAGE_PATH = new RegExp(`^(?:(?:brand|shared|uploads)/|(?:pages|blog|docs)/${NAME}/)?${NAME}\\.${IMAGE_EXT}$`);
// assets/files/<topic>/.../<file>
const FILE_PATH = new RegExp(`^files/(?:${NAME}/)+${NAME}\\.[a-z0-9]+$`);

// Bucket paths that predate the rules, as { prefix, note }. Deletes are denied
// by the bucket's IAM policy, so moved files linger here until someone with
// delete rights removes them.
const LEGACY = [];

const root = fileURLToPath(new URL('..', import.meta.url));
const { images } = JSON.parse(await readFile(join(root, 'src/data/images.json'), 'utf8'));

const errors = [];
const warnings = [];

// Images placed in entries: the cover, and Markdown images in the body.
const placed = new Set();
for (const path of await walk(join(root, 'src/content'))) {
  if (!path.endsWith('.mdx')) continue;
  const text = await readFile(join(root, 'src/content', path), 'utf8');
  const [, frontmatter = '', body = text] = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/) ?? [];
  for (const e of bodyImageErrors(body)) errors.push(`content: ${path}: ${e}`);
  for (const { url } of bodyImages(body)) if (url.startsWith(baseUrl)) placed.add(url.slice(baseUrl.length));
  const cover = parse(frontmatter)?.cover?.trim();
  if (cover?.startsWith(baseUrl)) placed.add(cover.slice(baseUrl.length));
  else if (cover && /^[a-z]+:|^\//i.test(cover)) errors.push(`content: ${path}: cover ${cover} is not in the asset bucket`);
  else if (cover) placed.add(cover);
}

// Registry entries
for (const [name, entry] of Object.entries(images)) {
  if (!IMAGE_PATH.test(name)) errors.push(`registry: "${name}" breaks the naming rules`);
  for (const locale of locales) {
    if (typeof entry.alt?.[locale] !== 'string') errors.push(`registry: "${name}" needs alt.${locale} (use "" for decorative images)`);
  }
}

await Promise.all(
  [...new Set([...Object.keys(images), ...placed])].map(async (name) => {
    const url = new URL(name, baseUrl).href;
    const status = await headStatus(url);
    if (status !== 200) errors.push(`cdn: ${url} -> ${status}`);
  }),
);

// Bucket contents
const bucketDir = process.env.ASSETS_BUCKET_DIR;
if (bucketDir) {
  for (const path of await walk(bucketDir)) {
    const legacy = LEGACY.find((l) => path.startsWith(l.prefix));
    if (legacy) {
      warnings.push(`bucket: ${path} (legacy: ${legacy.note})`);
    } else if (path.startsWith('img/')) {
      const name = path.slice('img/'.length);
      if (!IMAGE_PATH.test(name)) errors.push(`bucket: ${path} breaks the naming rules`);
      else if (!(name in images) && !placed.has(name)) warnings.push(`bucket: ${path} is neither in the registry nor placed in an entry`);
    } else if (!FILE_PATH.test(path)) {
      errors.push(`bucket: ${path} breaks the naming rules`);
    }
  }
} else {
  warnings.push('ASSETS_BUCKET_DIR not set, skipped bucket layout check');
}

for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
console.log(`check:images: ${Object.keys(images).length} registered, ${placed.size} placed in entries, ${errors.length} error(s), ${warnings.length} warning(s)`);
if (errors.length) process.exit(1);

// HTTP status of a HEAD request, retrying network failures (not HTTP errors).
async function headStatus(url, attempts = 3) {
  for (let i = 1; ; i++) {
    try {
      return (await fetch(url, { method: 'HEAD' })).status;
    } catch (err) {
      if (i === attempts) return err.cause?.code ?? err.message;
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
}

async function walk(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)));
}

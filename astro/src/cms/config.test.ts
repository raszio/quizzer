// The CMS config (generated from src/cms/config.yml and site.config.ts, served
// at /admin/config.yml) must agree with the content on disk: every collection
// is editable, every entry would open in the CMS with the fields it has, and
// every value the CMS offers in a list is one the build accepts. The build
// cannot see the CMS config, so this is where they meet.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { defaultLocale, locales } from '../i18n/locales.ts';
import { knownLocales, shared, siteConfig } from '../../site.config.ts';
import { imageBaseUrl, imagePrefix } from '../lib/bucket.ts';
import { cmsConfig, cmsConfigYaml } from './generate.ts';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const template = await readFile(join(repo, 'astro/src/cms/config.yml'), 'utf8');
const config = cmsConfig(template);

interface Field {
  name: string;
  widget?: string;
  required?: boolean;
  default?: unknown;
  options?: (string | { value: string })[];
  fields?: Field[];
  /** A list of single values. */
  field?: Field;
}
interface Collection {
  name: string;
  folder?: string;
  extension?: string;
  fields: Field[];
  files?: { name: string; file: string; i18n?: unknown; fields: Field[] }[];
}
const collections: Collection[] = config.collections;
const byName = (name: string) => {
  const c = collections.find((c) => c.name === name);
  assert.ok(c, `config.yml has no "${name}" collection`);
  return c;
};

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(path)));
    else out.push(path);
  }
  return out;
}

const frontmatter = (text: string) => parse(text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '') ?? {};

/** Every entry of a folder collection, per Locale: { locale, slug, data }. */
async function entries(c: Collection) {
  const base = join(repo, c.folder!);
  const list = [];
  for (const file of await walk(base)) {
    if (!file.endsWith(`.${c.extension}`)) continue;
    const [locale, ...rest] = relative(base, file).split('/');
    list.push({ locale, slug: rest.join('/').replace(/\.[^.]+$/, ''), data: frontmatter(await readFile(file, 'utf8')) });
  }
  return list;
}

const optionValues = (f: Field) => f.options!.map((o) => (typeof o === 'string' ? o : o.value));

test('the CMS edits every content collection', async () => {
  const folders = (await readdir(join(repo, 'astro/src/content'), { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  const edited = collections.filter((c) => c.folder).map((c) => relative('astro/src/content', c.folder!));
  // Page copy is checked below, file by file.
  for (const folder of folders.filter((f) => f !== 'pages')) assert.ok(edited.includes(folder), `src/content/${folder} is not in config.yml`);
});

for (const name of ['blog', 'docs', 'policies']) {
  test(`every ${name} entry opens in the CMS with the fields it has`, async () => {
    const c = byName(name);
    const fields = new Map(c.fields.map((f) => [f.name, f]));
    for (const { locale, slug, data } of await entries(c)) {
      assert.ok((locales as readonly string[]).includes(locale), `${name}/${locale}/${slug}: not in a Locale folder`);
      for (const key of Object.keys(data)) {
        assert.ok(fields.has(key) || key === config.i18n.canonical_slug?.key, `${name}/${locale}/${slug}: "${key}" is not a CMS field`);
      }
      for (const f of fields.values()) {
        if (f.widget === 'markdown' || f.name === 'body') continue;
        if (f.required !== false && f.default === undefined) assert.ok(f.name in data, `${name}/${locale}/${slug}: missing required "${f.name}"`);
        if (f.widget === 'select' && f.name in data) {
          assert.ok(optionValues(f).includes(data[f.name]), `${name}/${locale}/${slug}: "${f.name}: ${data[f.name]}" is not a CMS option`);
        }
      }
    }
  });
}

test('every Artigo names its default-Locale original in the canonical slug key', async () => {
  const key = config.i18n.canonical_slug.key;
  const posts = await entries(byName('blog'));
  const originals = new Set(posts.filter((p) => p.locale === defaultLocale).map((p) => p.slug));
  for (const { locale, slug, data } of posts) {
    if (locale === defaultLocale) assert.equal(data[key], slug, `blog/${locale}/${slug}: ${key} must be its own slug`);
    else assert.ok(originals.has(data[key]), `blog/${locale}/${slug}: ${key} "${data[key]}" is not an Artigo in ${defaultLocale}`);
  }
});

test('the CMS offers the same Artigo categories as the schema', async () => {
  const schema = await readFile(join(repo, 'astro/src/content.config.ts'), 'utf8');
  const categories = JSON.parse(schema.match(/category: z\.enum\((\[[^\]]+\])/)![1].replaceAll("'", '"'));
  const field = byName('blog').fields.find((f) => f.name === 'category')!;
  assert.deepEqual(optionValues(field).sort(), categories.sort());
});

test('the CMS uses the site Locales', () => {
  assert.deepEqual(config.i18n.locales, [...locales]);
  assert.equal(config.i18n.default_locale, defaultLocale);
});

test('the CMS uses the site\'s settings from site.config.ts', () => {
  assert.equal(config.backend.repo, siteConfig.repo);
  assert.equal(config.backend.base_url, shared.cmsAuthUrl);
  assert.equal(config.site_url, siteConfig.url);
  assert.equal(config.media_libraries.aws_s3.access_key_id, siteConfig.bucketAccessKeyId);
  assert.ok(!cmsConfigYaml(template).includes('from site.config.ts'), 'a template value was left unfilled');
});

test('uploads go only to this site\'s folder in the asset bucket', () => {
  const libraries = config.media_libraries;
  assert.equal(libraries.default, false, 'the repo must never store uploads');
  const prefixes = [libraries.aws_s3.prefix];
  const visit = (fields: Field[] = []) => {
    for (const f of fields as (Field & { media_libraries?: { aws_s3?: { prefix: string } } })[]) {
      if (f.media_libraries?.aws_s3) prefixes.push(f.media_libraries.aws_s3.prefix);
      visit(f.fields);
    }
  };
  for (const c of collections) {
    visit(c.fields);
    for (const file of c.files ?? []) visit(file.fields);
  }
  for (const prefix of prefixes) assert.equal(prefix, imagePrefix);
  assert.equal(`${libraries.aws_s3.public_url}/${libraries.aws_s3.prefix}`, imageBaseUrl);
});

test('per-Locale fields follow the site\'s Locales', () => {
  const field = (c: ReturnType<typeof cmsConfig>) =>
    (c.collections as Collection[]).find((c) => c.name === 'data')!.files!.find((f) => f.name === 'company')!.fields.find((f) => f.name === 'description')!;
  const names = (f: Field) => f.fields!.map((f) => f.name);
  assert.deepEqual(names(field(cmsConfig(template, { url: 'https://acme.test', repo: 'acme/site', bucketAccessKeyId: 'AKIATEST', imagePrefix: 'acme.test/assets/img/', locales: ['pt'] }))), ['pt']);
  const bilingual = cmsConfig(template, { url: 'https://acme.test', repo: 'acme/site', bucketAccessKeyId: 'AKIATEST', imagePrefix: 'acme.test/assets/img/', locales: ['en', 'pt'] });
  assert.deepEqual(names(field(bilingual)), ['pt', 'en']);
  assert.deepEqual([bilingual.i18n.locales, bilingual.i18n.default_locale], [['en', 'pt'], 'en']);
  const sections = (bilingual.collections as Collection[]).find((c) => c.name === 'data')!.files!.find((f) => f.name === 'docsSections')!;
  assert.equal((sections.fields[0] as Field & { summary: string }).summary, '{{fields.label.en}}');
});

/** Problems between a data file and the CMS fields that edit it. */
function dataErrors(fields: Field[], data: Record<string, unknown>, at: string): string[] {
  const errors: string[] = [];
  const names = new Set(fields.map((f) => f.name));
  // A Locale the site has not turned on may keep its values, ready for later.
  const offLocale = (key: string) => (knownLocales as readonly string[]).includes(key) && !(locales as readonly string[]).includes(key);
  for (const key of Object.keys(data)) if (!names.has(key) && !offLocale(key)) errors.push(`${at}.${key} is not a CMS field`);
  for (const f of fields) {
    const value = data[f.name];
    if (value === undefined || value === null) {
      if (f.required !== false) errors.push(`${at}.${f.name} is missing`);
    } else if (f.widget === 'object') errors.push(...dataErrors(f.fields!, value as Record<string, unknown>, `${at}.${f.name}`));
    else if (f.widget === 'list' && f.fields) {
      (value as Record<string, unknown>[]).forEach((item, i) => errors.push(...dataErrors(f.fields!, item, `${at}.${f.name}[${i}]`)));
    } else if (f.widget === 'list' && f.field) {
      (value as unknown[]).forEach((item, i) => errors.push(...dataErrors([f.field!], { [f.field!.name]: item }, `${at}.${f.name}[${i}]`)));
    } else if (f.widget === 'number' && typeof value !== 'number') errors.push(`${at}.${f.name} is not a number`);
    else if (f.widget === 'boolean' && typeof value !== 'boolean') errors.push(`${at}.${f.name} is not true or false`);
    else if (['string', 'text'].includes(f.widget!) && typeof value !== 'string') errors.push(`${at}.${f.name} is not text`);
  }
  return errors;
}

test('every data file opens in the CMS with the fields it has, in every Locale', async () => {
  for (const c of collections.filter((c) => c.files)) {
    for (const file of c.files!) {
      const paths = file.file.includes('{{locale}}') ? locales.map((l) => file.file.replace('{{locale}}', l)) : [file.file];
      for (const path of paths) {
        const data = JSON.parse(await readFile(join(repo, path), 'utf8'));
        assert.deepEqual(dataErrors(file.fields, data, path), []);
      }
    }
  }
});

test('the CMS edits every Page copy file', async () => {
  const edited = new Set(byName('pages').files!.map((f) => f.file));
  for (const locale of locales) {
    for (const name of await readdir(join(repo, 'astro/src/content/pages', locale))) {
      assert.ok(edited.has(`astro/src/content/pages/{{locale}}/${name}`), `src/content/pages/${locale}/${name} is not in config.yml`);
    }
  }
});

test('every file with a Locale in its path is translated in the CMS', () => {
  for (const collection of config.collections) {
    for (const file of collection.files ?? []) {
      if (file.file.includes('{{locale}}')) assert.ok(file.i18n, `${collection.name}/${file.name}: a {{locale}} path needs i18n`);
    }
  }
});

test('the Group of a Página de ajuda comes from the groups of the Seções', async () => {
  const field = byName('docs').fields.find((f) => f.name === 'group') as Field & { collection: string; file: string; value_field: string };
  assert.deepEqual([field.widget, field.collection, field.file, field.value_field], ['relation', 'data', 'docsSections', 'groups.*.id']);
  const { groups } = JSON.parse(await readFile(join(repo, 'astro/src/data/docs-sections.json'), 'utf8'));
  const sectionOf = new Map(groups.map((g: { id: string; section: string }) => [g.id, g.section]));
  for (const { locale, slug, data } of await entries(byName('docs'))) {
    if (data.group) assert.equal(sectionOf.get(data.group), slug.split('/')[0], `docs/${locale}/${slug}: group "${data.group}" is not a group of its Seção`);
  }
});

test('every entry and Page copy file has the SEO overrides the schema reads', async () => {
  const keys = (fields: Field[]) => fields.find((f) => f.name === 'seo')?.fields?.map((f) => f.name);
  const expected = ['title', 'image', 'noindex'];
  for (const name of ['blog', 'docs', 'policies']) assert.deepEqual(keys(byName(name).fields), expected, `${name} has no seo field`);
  for (const file of byName('pages').files!) {
    assert.deepEqual(keys(file.fields), expected, `${file.name} has no seo field`);
  }
});

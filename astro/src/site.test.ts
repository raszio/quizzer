// Builds the real site into a temporary folder and checks what it publishes.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'astro';

let outDir: string;
/** Built HTML by file name, relative to the output folder. */
const pages = new Map<string, string>();

before(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'gg-awards-'));
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), outDir, logLevel: 'error' });
  for (const file of await readdir(outDir, { recursive: true })) {
    if (file.endsWith('.html')) pages.set(file, await readFile(join(outDir, file), 'utf8'));
  }
});

after(() => rm(outDir, { recursive: true, force: true }));

test('the site is the voting page, the Show and the page for unknown addresses, and nothing else', () => {
  assert.deepEqual([...pages.keys()].sort(), ['404.html', 'index.html', 'show.html']);
});

test('every page is in Brazilian Portuguese', () => {
  for (const [file, html] of pages) assert.ok(/<html[^>]* lang="pt-BR"/.test(html), file);
});

test('every page asks search engines not to index it', () => {
  for (const [file, html] of pages) assert.ok(/<meta name="robots" content="noindex"/.test(html), file);
});

test('each page says what it is for', () => {
  assert.ok(/<title>Votação \| GG Awards 2026<\/title>/.test(pages.get('index.html') ?? ''), 'index.html');
  assert.ok(/<title>Apresentação \| GG Awards 2026<\/title>/.test(pages.get('show.html') ?? ''), 'show.html');
});

test('the page for unknown addresses leads to the voting', () => {
  assert.match(pages.get('404.html') ?? '', /<a [^>]*href="\/"/);
});

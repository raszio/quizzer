// Serves the built site with Cloudflare's local runtime and the settings that
// are deployed (cloudflare.config.ts), and checks what each address answers.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'astro';
import { Miniflare } from 'miniflare';
import { worker } from '../../cloudflare.config.ts';

let outDir: string;
let cloudflare: Miniflare;

const get = (path: string) =>
  cloudflare.dispatchFetch(`https://awards.davi.dev.br${path}`, { redirect: 'manual' });

before(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'gg-awards-hosting-'));
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), outDir, logLevel: 'error' });
  const { name, compatibilityDate, assets } = worker;
  cloudflare = new Miniflare({
    cf: false, // no download of sample request data
    workers: [{
      config: {
        name,
        compatibilityDate,
        assets: { ...assets, directory: outDir },
        // Miniflare requires code, but with static files only it never runs.
        manifest: { mainModule: 'none.js', modules: { 'none.js': { type: 'esm', contents: '' } } },
      },
    }],
  });
  await cloudflare.ready;
});

after(async () => {
  await cloudflare?.dispose();
  await rm(outDir, { recursive: true, force: true });
});

test('/ is the voting page', async () => {
  const response = await get('/');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<title>Votação \|/);
});

test('/show is the Show, without a redirect', async () => {
  const response = await get('/show');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<title>Apresentação \|/);
});

test('an event ID in the address reaches the page', async () => {
  assert.equal((await get('/?event=example')).status, 200);
  assert.equal((await get('/show?event=example')).status, 200);
});

test('/show/ leads to /show', async () => {
  const response = await get('/show/');
  assert.equal(response.status, 307);
  assert.equal(response.headers.get('location'), '/show');
});

test('an unknown address answers 404 with a page that leads to the voting', async () => {
  const response = await get('/nao-existe');
  assert.equal(response.status, 404);
  const html = await response.text();
  assert.match(html, /<title>Página não encontrada \|/);
  assert.match(html, /<a [^>]*href="\/"/);
});

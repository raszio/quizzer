// Checks netlify.toml against the project it publishes. What each address
// answers follows from the file names, which site.test.ts checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse } from 'smol-toml';
import astroConfig from '../astro.config.mjs';

const root = new URL('../../', import.meta.url);
const source = await readFile(new URL('netlify.toml', root), 'utf8');
const config = parse(source) as {
  build: { command: string; publish: string; environment: Record<string, string> };
  redirects?: unknown;
};

test('Netlify publishes the folder that Astro builds', () => {
  const outDir = new URL(astroConfig.outDir ?? 'dist', new URL('astro/', root));
  assert.equal(new URL(config.build.publish, root).href, outDir.href);
});

test('Netlify runs the build script', async () => {
  const { scripts } = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  assert.equal(config.build.command, 'npm run build');
  assert.ok(scripts.build);
});

test('Netlify builds with the Node.js version that CI uses', async () => {
  const ci = await readFile(new URL('.github/workflows/ci.yml', root), 'utf8');
  assert.equal(config.build.environment.NODE_VERSION, /node-version: (\S+)/.exec(ci)?.[1]);
});

test('no redirect rule hides the page for unknown addresses', () => {
  assert.equal(config.redirects, undefined);
});

test('the file sets no N8N address', () => {
  // A value here would also win over the one set in Netlify.
  assert.doesNotMatch(source, /PUBLIC_N8N_BASE_URL\s*=/);
  assert.doesNotMatch(source, /\/webhook/);
});

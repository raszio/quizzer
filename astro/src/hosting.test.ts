// Checks netlify.toml against the project it publishes. What each address
// answers follows from the file names, which site.test.ts checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

/** Builds the site into a temporary folder, with these variables added. */
async function buildWith(variables: Record<string, string>) {
  const { PUBLIC_N8N_BASE_URL: _, NETLIFY: __, ...env } = process.env;
  const outDir = await mkdtemp(join(tmpdir(), 'gg-awards-'));
  try {
    const { status, stdout, stderr } = spawnSync('npx', ['astro', 'build', '--outDir', outDir], {
      cwd: fileURLToPath(new URL('astro/', root)), env: { ...env, ...variables }, encoding: 'utf8',
    });
    return { status, output: stdout + stderr };
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
}

test('a build on Netlify without the N8N address fails and says what to do', async () => {
  for (const variables of [{ NETLIFY: 'true' }, { NETLIFY: 'true', PUBLIC_N8N_BASE_URL: ' ' }]) {
    const { status, output } = await buildWith(variables);
    assert.notEqual(status, 0);
    assert.match(output, /PUBLIC_N8N_BASE_URL is not set in Netlify/);
  }
});

test('a build on Netlify with the N8N address, and one elsewhere without it, succeed', async () => {
  for (const variables of [{ NETLIFY: 'true', PUBLIC_N8N_BASE_URL: 'https://n8n.example.com/webhook' }, {}]) {
    const { status, output } = await buildWith(variables);
    assert.equal(status, 0, output);
  }
});

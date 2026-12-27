// Text must stay readable on every surface it can sit on: WCAG AA, 4.5:1
// (docs/adr/0002-brand-tokens-in-site-css.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('global.css', import.meta.url), 'utf8');

function luminance(token: string): number {
  const hex = css.match(new RegExp(`--color-${token}:\\s*#([0-9A-F]{6});`, 'i'))?.[1];
  assert.ok(hex, `global.css has no six-digit --color-${token}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

const pairs = [
  ...['surface', 'surface-alt', 'surface-raised', 'stage', 'envelope'].flatMap((surface) => ['ink', 'ink-muted', 'primary', 'danger'].map((text) => [text, surface])),
  ...['primary', 'primary-hover'].map((fill) => ['on-primary', fill]),
  ['on-live', 'live'],
  // The two ends of gold-text, which only stands on the page and on the stage.
  ...['surface', 'stage'].flatMap((surface) => ['primary-bright', 'primary-deep'].map((text) => [text, surface])),
];

for (const [text, surface] of pairs) {
  test(`${text} is readable on ${surface}`, () => {
    const ratio = contrast(text, surface);
    assert.ok(ratio >= 4.5, `${ratio.toFixed(2)}:1`);
  });
}

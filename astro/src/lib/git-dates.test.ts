import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseGitLog, parseIgnoreRevs } from './git-dates.ts';

test('each file takes the date of the newest commit that touched it', () => {
  const log = [
    '',
    'aaa 2026-10-16T08:21:51-03:00\n\nsrc/content/blog/pt/a.mdx\nsrc/content/blog/en/a.mdx\n',
    'bbb 2026-10-15T22:06:03-03:00\n\nsrc/content/blog/pt/a.mdx\nsrc/content/pages/pt/home.json\n',
  ].join('\0');
  const dates = parseGitLog(log);
  assert.equal(dates.get('src/content/blog/pt/a.mdx')?.toISOString(), '2026-10-16T11:21:51.000Z');
  assert.equal(dates.get('src/content/pages/pt/home.json')?.toISOString(), '2026-10-16T01:06:03.000Z');
  assert.equal(dates.size, 3);
});

test('commits without files, such as merges, are skipped', () => {
  const dates = parseGitLog('\x00aaa 2026-10-16T08:21:51-03:00\n\x00bbb 2026-10-15T10:00:00-03:00\n\nsrc/content/x.mdx\n');
  assert.equal(dates.get('src/content/x.mdx')?.toISOString(), '2026-10-15T13:00:00.000Z');
});

test('no history means no dates', () => {
  assert.equal(parseGitLog('').size, 0);
});

test('ignored commits do not move a date, and a file changed only by them has none', () => {
  const log = '\x00aaa 2026-10-16T08:00:00-03:00\n\nsrc/content/a.mdx\nsrc/content/b.mdx\n\x00bbb 2026-10-12T08:00:00-03:00\n\nsrc/content/a.mdx\n';
  const dates = parseGitLog(log, new Set(['aaa']));
  assert.equal(dates.get('src/content/a.mdx')?.toISOString(), '2026-10-12T11:00:00.000Z');
  assert.equal(dates.has('src/content/b.mdx'), false);
});

test('an ignore-revs file lists one hash per line, with comments', () => {
  const a = 'a'.repeat(40);
  const b = 'b'.repeat(40);
  assert.deepEqual([...parseIgnoreRevs(`# Migration\n${a} # first\n\n  ${b}\n`)], [a, b]);
  assert.throws(() => parseIgnoreRevs('7d4b6b8\n'), /not a full commit hash/);
});

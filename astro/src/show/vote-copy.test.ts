import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CallOptions, HostError, Result, VoteRow } from '../n8n/client.ts';
import { voteCopy } from './vote-copy.ts';

type Answer = Result<{ votes: VoteRow[] }, HostError>;

/** Like the browser's localStorage, which keeps only text. */
function fakeStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const rows = (...guestIds: string[]): VoteRow[] =>
  guestIds.map((guestId) => ({ guestId, contestId: 'risada', nomineeId: 'ana', votedAt: '2026-12-20T12:00:00.000Z' }));
const good = (...guestIds: string[]): Answer => ({ ok: true, data: { votes: rows(...guestIds) } });
const bad: Answer = { ok: false, error: { code: 'unavailable' } };

/** A copy whose requests are answered by hand, in any order, at a time set by hand. */
function setup({ storage = fakeStorage(), eventId = 'gala' } = {}) {
  const requests: { options?: CallOptions; answer: (answer: Answer) => void }[] = [];
  const clock = { now: 1_000_000 };
  const copy = voteCopy(storage, eventId,
    (options) => new Promise((answer) => requests.push({ options, answer })), () => clock.now);
  return { storage, requests, clock, copy };
}

test('a background read keeps its Votes, also after a reload', async () => {
  const { storage, requests, copy } = setup();
  assert.equal(copy.latest(), undefined);
  const reading = copy.refresh();
  requests[0].answer(good('g1'));
  await reading;
  assert.deepEqual(copy.latest(), { votes: rows('g1'), readAt: 1_000_000 });
  assert.deepEqual(setup({ storage }).copy.latest(), copy.latest());
});

test('a failed background read leaves the copy as it was', async () => {
  const { requests, copy } = setup();
  const first = copy.refresh();
  requests[0].answer(good('g1'));
  await first;
  const second = copy.refresh();
  requests[1].answer(bad);
  await second;
  assert.deepEqual(copy.latest()?.votes, rows('g1'));
});

test('a Reveal uses fresh Votes, asked for with a limit of 4 seconds, and keeps them', async () => {
  const { requests, copy } = setup();
  const reveal = copy.forReveal();
  assert.equal(requests[0].options?.timeoutMs, 4000);
  requests[0].answer(good('g1', 'g2'));
  assert.deepEqual(await reveal, { ok: true, data: { votes: rows('g1', 'g2') } });
  assert.deepEqual(copy.latest()?.votes, rows('g1', 'g2'));
});

test('a Reveal that cannot read the Votes uses the copy and says when it was read', async () => {
  const { requests, clock, copy } = setup();
  const reading = copy.refresh();
  requests[0].answer(good('g1'));
  await reading;
  clock.now += 30_000;
  const reveal = copy.forReveal();
  requests[1].answer(bad);
  assert.deepEqual(await reveal, { ok: true, data: { votes: rows('g1'), staleSince: 1_000_000 } });
});

test('without a copy, a Reveal that cannot read the Votes fails', async () => {
  const { requests, copy } = setup();
  const reveal = copy.forReveal();
  requests[0].answer(bad);
  assert.deepEqual(await reveal, bad);
});

test('a late answer does not replace the Votes of a later request', async () => {
  const { requests, copy } = setup();
  const slow = copy.refresh();
  const reveal = copy.forReveal();
  requests[1].answer(good('g1', 'g2'));
  await reveal;
  requests[0].answer(good('g1'));
  await slow;
  assert.deepEqual(copy.latest()?.votes, rows('g1', 'g2'));
});

test('a late answer is still kept when the later request failed', async () => {
  const { requests, copy } = setup();
  const slow = copy.refresh();
  const reveal = copy.forReveal();
  requests[1].answer(bad);
  await reveal;
  requests[0].answer(good('g1'));
  await slow;
  assert.deepEqual(copy.latest()?.votes, rows('g1'));
});

test('clearing removes the copy, and an answer still on its way does not bring it back', async () => {
  const { storage, requests, copy } = setup();
  const first = copy.refresh();
  requests[0].answer(good('g1'));
  await first;
  const slow = copy.refresh();
  copy.clear();
  requests[1].answer(good('g1'));
  await slow;
  assert.equal(copy.latest(), undefined);
  assert.equal(setup({ storage }).copy.latest(), undefined);
});

test('another Event has its own copy', async () => {
  const { storage, requests, copy } = setup();
  const reading = copy.refresh();
  requests[0].answer(good('g1'));
  await reading;
  const other = setup({ storage, eventId: 'exemplo' });
  assert.equal(other.copy.latest(), undefined);
  other.copy.clear();
  assert.deepEqual(setup({ storage }).copy.latest()?.votes, rows('g1'));
});

test('the copy is fresh until a background read has been missed', async () => {
  const { requests, clock, copy } = setup();
  const reading = copy.refresh();
  requests[0].answer(good('g1'));
  await reading;
  // The next read starts after a minute and can take 10 seconds.
  clock.now += 70_000;
  assert.equal(copy.isFresh(), true);
  clock.now += 10_000;
  assert.equal(copy.isFresh(), false);
});

test('unreadable content counts as no copy', () => {
  assert.equal(setup({ storage: { ...fakeStorage(), getItem: () => '{oops' } }).copy.latest(), undefined);
});

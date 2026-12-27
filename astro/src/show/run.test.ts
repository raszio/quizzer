// The Show as the Host moves through it, with an N8N whose Votes are set by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HostError, Result, ShowData, VoteRow } from '../n8n/client.ts';
import type { StorageSource } from '../storage.ts';
import { blockedStorage, fakeStorage } from '../testing/fake-storage.ts';
import { resultStore } from './results.ts';
import { runShow } from './run.ts';
import { sessionStore } from './session.ts';
import { voteCopy } from './vote-copy.ts';

const contest = (id: string) => ({ id, title: id, subtitle: null, description: null, nominees: ['ana', 'bia'].map((name) => ({ id: `${id}-${name}`, name, photoUrl: '', text: null })) });
const data: ShowData = {
  now: '2026-12-31T20:00:00.000Z',
  event: { id: 'gala', title: 'Gala', closesAt: '2026-12-31T23:30:00-03:00' }, contests: [contest('risada'), contest('atraso')], guestCount: 3,
};
/** Votes in "risada", by Guests g0, g1, … */
const rows = (...names: string[]): VoteRow[] =>
  names.map((name, i) => ({ guestId: `g${i}`, contestId: 'risada', nomineeId: `risada-${name}`, votedAt: '' }));

const NOON = 1_000_000;

/** Opens the Show in a browser with these storages. `log` has every step and notice, oldest first. */
function setup({ local = fakeStorage(), tab = fakeStorage() }: { local?: StorageSource; tab?: StorageSource } = {}) {
  const n8n: { answer: Result<{ votes: VoteRow[] }, HostError>; now: number } = { answer: { ok: true, data: { votes: rows('ana', 'ana', 'bia') } }, now: NOON };
  const log: string[] = [];
  const copy = voteCopy(local, 'gala', async () => n8n.answer, () => n8n.now);
  const show = runShow({
    data, copy, results: resultStore(local, 'gala'), session: sessionStore(tab, 'gala'),
    onStep: (step) => log.push(step.id),
    onNotice: (notice) => log.push(`(${notice})`),
  });
  return { n8n, log, copy, show, reload: () => setup({ local, tab }) };
}
const fail = { ok: false, error: { code: 'unavailable' } } as const;

test('the Host moves from the opening through the Reveal, and back', async () => {
  const { show, log } = setup();
  assert.equal(show.step().id, 'opening');
  for (let i = 0; i < 4; i++) await show.move(1);
  assert.deepEqual(log, ['title:risada', '(counting)', 'nominees:risada', 'envelope:risada', 'winner:risada']);
  await show.move(-1);
  assert.equal(show.step().id, 'envelope:risada');
});

test('moving at either end does not draw the screen again', async () => {
  const { show, log } = setup();
  await show.move(-1);
  assert.deepEqual(log, []);
});

test('a result stays as it was counted, after going back, later Votes, a reload and a closed tab', async () => {
  const local = fakeStorage();
  const first = setup({ local });
  for (let i = 0; i < 4; i++) await first.show.move(1);
  const { show } = first.reload();
  assert.equal(show.step().id, 'winner:risada');

  const other = setup({ local });
  other.n8n.answer = { ok: true, data: { votes: rows('bia', 'bia', 'bia') } };
  for (let i = 0; i < 4; i++) await other.show.move(1);
  const step = other.show.step();
  assert.ok(step.kind === 'winner');
  assert.deepEqual(step.result, { finalistIds: ['risada-ana', 'risada-bia'], winnerIds: ['risada-ana'], tally: [{ nomineeId: 'risada-ana', votes: 2 }, { nomineeId: 'risada-bia', votes: 1 }] });
});

test('keys pressed while the Votes are counted do nothing', async () => {
  const { show, log } = setup();
  await show.move(1);
  await Promise.all([show.move(1), show.move(1), show.move(-1)]);
  assert.deepEqual(log.slice(1), ['(counting)', 'nominees:risada']);
});

test('without Votes to count, the title stays and the Host can try again', async () => {
  const { show, log, n8n } = setup();
  const { answer } = n8n;
  n8n.answer = fail;
  for (let i = 0; i < 2; i++) await show.move(1);
  assert.equal(show.step().id, 'title:risada');
  assert.deepEqual(log.slice(1), ['(counting)', '(unavailable)']);
  n8n.answer = answer;
  await show.move(1);
  assert.equal(show.step().id, 'nominees:risada');
});

test('the title says how many Guests have voted, and since when the Votes are old', async () => {
  const { show, copy, n8n } = setup();
  await copy.refresh();
  assert.deepEqual(show.votes(), {}, 'nothing on the opening');
  await show.move(1);
  assert.deepEqual(show.votes(), { voted: { count: 3, guests: 3 }, staleSince: undefined });
  n8n.now += 120_000;
  assert.equal(show.votes().staleSince, NOON);
  n8n.answer = { ok: true, data: { votes: rows('ana', 'ana', 'bia', 'bia') } };
  await copy.refresh();
  assert.deepEqual(show.votes(), { voted: { count: 4, guests: 4 }, staleSince: undefined }, 'a Guest was added after the data was loaded');
});

test('a result from an old copy keeps its mark, also after the tab is closed', async () => {
  const local = fakeStorage();
  const { show, copy, n8n } = setup({ local });
  await copy.refresh();
  n8n.answer = fail;
  n8n.now += 30_000;
  for (let i = 0; i < 2; i++) await show.move(1);
  assert.equal(show.step().id, 'nominees:risada');
  assert.deepEqual(show.votes(), { staleSince: NOON });

  const other = setup({ local });
  for (let i = 0; i < 2; i++) await other.show.move(1);
  assert.deepEqual(other.show.votes(), { staleSince: NOON });
  for (let i = 0; i < 3; i++) await other.show.move(1);
  assert.equal(other.show.step().id, 'title:atraso');
  assert.deepEqual(other.show.votes(), { voted: { count: 0, guests: 3 }, staleSince: undefined });
});

test('the Show goes on when the browser stores nothing', async () => {
  for (const storage of [fakeStorage({ full: true }), blockedStorage]) {
    const { show, copy, n8n } = setup({ local: storage, tab: storage });
    await copy.refresh();
    n8n.answer = fail;
    for (let i = 0; i < 4; i++) await show.move(1);
    assert.equal(show.step().id, 'winner:risada');
    assert.deepEqual(show.votes(), { staleSince: NOON });
    n8n.answer = { ok: true, data: { votes: rows('bia') } };
    for (let i = 0; i < 3; i++) await show.move(-1);
    assert.equal(show.step().id, 'title:risada');
    await show.move(1);
    assert.equal(show.step().id, 'nominees:risada', 'the result stays');
  }
});

test('clearing the results lets the Host rehearse again, without the Votes of the rehearsal', async () => {
  const { show, copy, n8n } = setup();
  for (let i = 0; i < 2; i++) await show.move(1);
  assert.equal(show.storedResults(), 1);
  for (let i = 0; i < 2; i++) await show.move(-1);
  n8n.answer = fail;
  show.clearResults();
  assert.equal(show.storedResults(), 0);
  assert.equal(copy.latest(), undefined);
  for (let i = 0; i < 2; i++) await show.move(1);
  assert.equal(show.step().id, 'title:risada');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countPlaces, countGuests } from './places.ts';

const nominee = (id: string) => ({ id, name: id, photoUrl: '', text: null });
const contest = { id: 'risada', title: 'Melhor Risada', description: null, nominees: ['ana', 'bia', 'caio', 'duda', 'eva'].map(nominee) };

const vote = (guestId: string, nomineeId: string, contestId = 'risada') =>
  ({ guestId, nomineeId, contestId, votedAt: '2026-12-20T12:00:00.000Z' });

/** One Vote per Guest: `{ ana: 2 }` is two Guests who chose Ana. */
const votes = (counts: Record<string, number>) => Object.entries(counts)
  .flatMap(([nomineeId, count]) => Array.from({ length: count }, (_, i) => vote(`${nomineeId}-${i}`, nomineeId)));

test('the three highest counts get the Places, 3rd first', () => {
  assert.deepEqual(countPlaces(contest, votes({ ana: 2, bia: 5, caio: 1, duda: 3 })), [
    { place: 3, votes: 2, nomineeIds: ['ana'] },
    { place: 2, votes: 3, nomineeIds: ['duda'] },
    { place: 1, votes: 5, nomineeIds: ['bia'] },
  ]);
});

/** Each Place as "place: votes nominees". */
const summary = (rows: ReturnType<typeof vote>[]) =>
  countPlaces(contest, rows).map(({ place, votes, nomineeIds }) => `${place}: ${votes} ${nomineeIds.join('+')}`);

test('Nominees with the same count share a Place, and the next count gets the next Place', () => {
  assert.deepEqual(summary(votes({ ana: 9, bia: 6, caio: 9, duda: 4 })), ['3: 4 duda', '2: 6 bia', '1: 9 ana+caio']);
  assert.deepEqual(summary(votes({ ana: 9, bia: 6, caio: 6, duda: 4 })), ['3: 4 duda', '2: 6 bia+caio', '1: 9 ana']);
  assert.deepEqual(summary(votes({ ana: 9, bia: 6, caio: 4, duda: 4, eva: 1 })), ['3: 4 caio+duda', '2: 6 bia', '1: 9 ana']);
});

test('with fewer than three counts, the lowest Places are left out', () => {
  assert.deepEqual(summary(votes({ ana: 1, bia: 6 })), ['2: 1 ana', '1: 6 bia']);
  assert.deepEqual(summary(votes({ ana: 2, bia: 2, caio: 2, duda: 2, eva: 2 })), ['1: 2 ana+bia+caio+duda+eva']);
});

test('without Votes there are no Places', () => {
  assert.deepEqual(summary([]), []);
});

test('only the first Vote of a Guest in the Contest counts', () => {
  assert.deepEqual(summary([vote('g1', 'ana'), vote('g2', 'bia'), vote('g1', 'ana'), vote('g1', 'bia'), vote('g3', 'bia')]),
    ['2: 1 ana', '1: 2 bia']);
});

test('Votes in other Contests do not count, nor use up the Guest\'s Vote in this one', () => {
  assert.deepEqual(summary([vote('g1', 'ana', 'atraso'), vote('g1', 'bia')]), ['1: 1 bia']);
});

test('rows for unknown Nominees are ignored, as if they did not exist', () => {
  assert.deepEqual(summary([vote('g1', 'zeca'), vote('g2', 'zeca'), vote('g1', 'ana')]), ['1: 1 ana']);
});

test('the Guests who voted are counted once, with the same rules', () => {
  assert.equal(countGuests(contest, []), 0);
  assert.equal(countGuests(contest, votes({ ana: 2, bia: 5 })), 7);
  assert.equal(countGuests(contest, [
    vote('g1', 'ana'), vote('g1', 'bia'), vote('g2', 'zeca'), vote('g3', 'ana', 'atraso'), vote('g4', 'ana'),
  ]), 2);
});

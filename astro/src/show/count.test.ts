import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countGuests, countOutcome } from './count.ts';

const nominee = (id: string) => ({ id, name: id, photoUrl: '', text: null });
const contest = { id: 'risada', title: 'Melhor Risada', subtitle: null, description: null, nominees: ['ana', 'bia', 'caio', 'duda', 'eva'].map(nominee) };

const vote = (guestId: string, nomineeId: string, contestId = 'risada') =>
  ({ guestId, nomineeId, contestId, votedAt: '2026-12-20T12:00:00.000Z' });

/** One Vote per Guest: `{ ana: 2 }` is two Guests who chose Ana. */
const votes = (counts: Record<string, number>) => Object.entries(counts)
  .flatMap(([nomineeId, count]) => Array.from({ length: count }, (_, i) => vote(`${nomineeId}-${i}`, nomineeId)));

/** The outcome as "finalists > winners votes". The first Nominee draws the lowest lot, so chance prefers the Contest's order. */
function summary(rows: ReturnType<typeof vote>[], lots = [1, 2, 3, 4, 5]) {
  const left = [...lots];
  const { finalistIds, winnerIds, tally } = countOutcome(contest, rows, () => left.shift()!);
  return `${finalistIds.join('+')} > ${winnerIds.join('+')} ${tally[0]?.votes ?? 0}`;
}

test('the four highest counts are the Finalists, in the order of the Contest, and the highest wins', () => {
  assert.equal(summary(votes({ ana: 2, bia: 5, caio: 1, duda: 3, eva: 4 })), 'ana+bia+duda+eva > bia 5');
});

test('when one Nominee has all the Votes, chance chooses the other Finalists', () => {
  assert.equal(summary(votes({ eva: 7 })), 'ana+bia+caio+eva > eva 7');
  assert.equal(summary(votes({ eva: 7 }), [4, 3, 2, 1, 5]), 'bia+caio+duda+eva > eva 7');
});

test('chance fills only the places that Nominees with Votes leave free', () => {
  assert.equal(summary(votes({ duda: 1, eva: 7, caio: 2 }), [2, 1, 5, 4, 3]), 'bia+caio+duda+eva > eva 7');
});

test('chance decides a tie for the last Finalist', () => {
  const rows = votes({ ana: 9, bia: 6, caio: 5, duda: 1, eva: 1 });
  assert.equal(summary(rows), 'ana+bia+caio+duda > ana 9');
  assert.equal(summary(rows, [1, 2, 3, 5, 4]), 'ana+bia+caio+eva > ana 9');
});

test('Nominees who share the highest count all win, and all are Finalists', () => {
  assert.equal(summary(votes({ ana: 9, caio: 9, duda: 4 })), 'ana+bia+caio+duda > ana+caio 9');
  assert.equal(summary(votes({ ana: 2, bia: 2, caio: 2, duda: 2, eva: 2 })), 'ana+bia+caio+duda+eva > ana+bia+caio+duda+eva 2');
});

test('without Votes there are Finalists but no Winner', () => {
  assert.equal(summary([], [5, 4, 3, 2, 1]), 'bia+caio+duda+eva >  0');
});

test('a Contest with fewer than four Nominees has them all as Finalists', () => {
  const small = { ...contest, nominees: contest.nominees.slice(0, 2) };
  assert.deepEqual(countOutcome(small, votes({ bia: 1 })), { finalistIds: ['ana', 'bia'], winnerIds: ['bia'], tally: [{ nomineeId: 'bia', votes: 1 }] });
});

test('the tally has every Nominee with Votes, highest first, and starts with the same four as the Finalists', () => {
  const lots = [1, 2, 3, 5, 4];
  const { finalistIds, tally } = countOutcome(contest, votes({ ana: 1, bia: 6, caio: 9, duda: 1, eva: 1 }), () => lots.shift()!);
  assert.deepEqual(tally.map(({ nomineeId, votes }) => `${nomineeId} ${votes}`), ['caio 9', 'bia 6', 'ana 1', 'eva 1', 'duda 1']);
  assert.deepEqual(finalistIds, ['ana', 'bia', 'caio', 'eva']);
  assert.deepEqual(countOutcome(contest, votes({ eva: 2 })).tally, [{ nomineeId: 'eva', votes: 2 }]);
});

/** The Winners only. */
const winners = (rows: ReturnType<typeof vote>[]) => summary(rows).split(' > ')[1];

test('only the first Vote of a Guest in the Contest counts', () => {
  assert.equal(winners([vote('g1', 'ana'), vote('g2', 'bia'), vote('g1', 'ana'), vote('g1', 'bia'), vote('g3', 'bia')]), 'bia 2');
});

test('Votes in other Contests do not count, nor use up the Guest\'s Vote in this one', () => {
  assert.equal(winners([vote('g1', 'ana', 'atraso'), vote('g1', 'bia')]), 'bia 1');
});

test('rows for unknown Nominees are ignored, as if they did not exist', () => {
  assert.equal(winners([vote('g1', 'zeca'), vote('g2', 'zeca'), vote('g1', 'ana')]), 'ana 1');
});

test('the Guests who voted are counted once, with the same rules', () => {
  assert.equal(countGuests(contest, []), 0);
  assert.equal(countGuests(contest, votes({ ana: 2, bia: 5 })), 7);
  assert.equal(countGuests(contest, [
    vote('g1', 'ana'), vote('g1', 'bia'), vote('g2', 'zeca'), vote('g3', 'ana', 'atraso'), vote('g4', 'ana'),
  ]), 2);
});

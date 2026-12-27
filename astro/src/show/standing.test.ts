import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standingOf } from './standing.ts';

/** The entries as "nominees votes share", with a star for a Winner and brackets for the group. */
function summary(counts: Record<string, number>) {
  const tally = Object.entries(counts).map(([nomineeId, votes]) => ({ nomineeId, votes }));
  const winnerIds = tally.filter(({ votes }) => votes === tally[0].votes).map(({ nomineeId }) => nomineeId);
  return standingOf({ tally, winnerIds }).entries.map(({ nomineeIds, named, wins, votes, share }) =>
    `${named ? nomineeIds.join() : `[${nomineeIds.join('+')}]`}${wins ? '*' : ''} ${votes} ${Math.round(share * 100)}%`);
}

test('up to four Nominees with Votes are all named', () => {
  assert.deepEqual(summary({ ana: 7 }), ['ana* 7 100%']);
  assert.deepEqual(summary({ ana: 4, bia: 3, caio: 2, duda: 1 }), ['ana* 4 40%', 'bia 3 30%', 'caio 2 20%', 'duda 1 10%']);
});

test('with more than four, the others share one entry', () => {
  assert.deepEqual(summary({ ana: 10, bia: 5, caio: 2, duda: 1, eva: 1, fabio: 1 }),
    ['ana* 10 50%', 'bia 5 25%', 'caio 2 10%', 'duda 1 5%', '[eva+fabio] 2 10%']);
  assert.deepEqual(summary({ ana: 6, bia: 1, caio: 1, duda: 1, eva: 1 }).at(-1), '[eva] 1 10%');
});

test('every Winner is named, also when more than four share the highest count', () => {
  assert.deepEqual(summary({ ana: 2, bia: 2, caio: 2, duda: 2, eva: 2 }),
    ['ana* 2 20%', 'bia* 2 20%', 'caio* 2 20%', 'duda* 2 20%', 'eva* 2 20%']);
});

test('the total is the number of Votes in the Contest', () => {
  assert.equal(standingOf({ tally: [{ nomineeId: 'ana', votes: 3 }, { nomineeId: 'bia', votes: 2 }], winnerIds: ['ana'] }).total, 5);
});

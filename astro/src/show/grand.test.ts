import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grandPrizeOf } from './grand.ts';
import type { Results } from './results.ts';

const PEOPLE = ['Ana', 'Bia', 'Caio', 'Duda', 'Eva'];
const contest = (id: string) => ({
  id, title: id, subtitle: null, description: null,
  nominees: PEOPLE.map((name) => ({ id: `${id}-${name}`, name, photoUrl: '', text: null })),
});
const contests = [contest('risada'), contest('atraso')];

/** The result of a Contest with these counts. */
function result(id: string, votes: Record<string, number>): Results {
  const tally = Object.entries(votes).map(([name, votes]) => ({ nomineeId: `${id}-${name}`, votes })).sort((a, b) => b.votes - a.votes);
  const winnerIds = tally.filter((each) => each.votes === tally[0].votes).map(({ nomineeId }) => nomineeId);
  return { [id]: { finalistIds: [], winnerIds, tally } };
}
const names = (people: { name: string }[] = []) => people.map(({ name }) => name).join('+');

test('the Votes of a person in every Contest count together, also without winning one', () => {
  const grand = grandPrizeOf(contests, { ...result('risada', { Ana: 5, Bia: 4 }), ...result('atraso', { Caio: 5, Bia: 4 }) })!;
  assert.equal(names(grand.winners), 'Bia');
  assert.deepEqual(grand.contenders.map(({ name, votes, wins }) => [name, votes, wins]), [['Bia', 8, 0], ['Ana', 5, 1], ['Caio', 5, 1]]);
  assert.deepEqual(grand.contenders[0].nominees.map(({ id }) => id), ['risada-Bia', 'atraso-Bia']);
  assert.deepEqual(grand.counts.map(({ contest, votes }) => [contest.id, votes]), [['risada', 9], ['atraso', 9]]);
  assert.equal(grand.total, 18);
});

test('there is no Grand Prize until every Contest is counted, nor without Votes', () => {
  assert.equal(grandPrizeOf(contests, result('risada', { Ana: 5 })), undefined);
  assert.equal(grandPrizeOf(contests, { ...result('risada', {}), ...result('atraso', {}) }), undefined);
  assert.equal(grandPrizeOf([], {}), undefined);
});

test('the finalists are the first four, by name; more Contests won decide between equal counts', () => {
  const grand = grandPrizeOf(contests, { ...result('risada', { Eva: 9, Duda: 3, Caio: 2, Bia: 1 }), ...result('atraso', { Ana: 2, Bia: 1 }) })!;
  assert.equal(names(grand.contenders), 'Eva+Duda+Ana+Bia+Caio');
  assert.equal(names(grand.finalists), 'Ana+Bia+Duda+Eva');
});

test('people who share the highest count all win, and all are finalists', () => {
  const grand = grandPrizeOf([contests[0]], result('risada', { Eva: 2, Duda: 2, Caio: 2, Bia: 2, Ana: 2 }))!;
  assert.equal(names(grand.winners), 'Ana+Bia+Caio+Duda+Eva');
  assert.equal(names(grand.finalists), 'Ana+Bia+Caio+Duda+Eva');
});

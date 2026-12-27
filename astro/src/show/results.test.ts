import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeStorage } from '../testing/fake-storage.ts';
import { resultStore } from './results.ts';

const ana = { finalistIds: ['ana', 'bia'], winnerIds: ['ana'], tally: [{ nomineeId: 'ana', votes: 5 }] };
const bia = { finalistIds: ['ana', 'bia'], winnerIds: ['bia'], tally: [{ nomineeId: 'bia', votes: 6 }], staleSince: 1_000_000 };

const nobody = { finalistIds: ['ana', 'bia'], winnerIds: [], tally: [] };

test('a kept result is found again, with the age of its Votes, also one without a Winner', () => {
  const storage = fakeStorage();
  resultStore(storage, 'gala').keep('risada', bia);
  resultStore(storage, 'gala').keep('karaoke', nobody);
  assert.deepEqual(resultStore(storage, 'gala').load(), { risada: bia, karaoke: nobody });
});

test('the first result of a Contest stays, whatever comes later', () => {
  for (const storage of [fakeStorage(), fakeStorage({ full: true })]) {
    const results = resultStore(storage, 'gala');
    results.keep('risada', ana);
    results.keep('risada', bia);
    assert.deepEqual(results.load(), { risada: ana });
  }
});

test('clearing removes the results of this Event only, and a new one can be kept', () => {
  const storage = fakeStorage();
  const results = resultStore(storage, 'gala');
  results.keep('risada', ana);
  resultStore(storage, 'exemplo').keep('risada', bia);
  results.clear();
  assert.deepEqual(results.load(), {});
  assert.deepEqual(resultStore(storage, 'exemplo').load(), { risada: bia });
  results.keep('risada', bia);
  assert.deepEqual(results.load(), { risada: bia });
});

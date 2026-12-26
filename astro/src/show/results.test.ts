import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeStorage } from '../testing/fake-storage.ts';
import { resultStore } from './results.ts';

const ana = { places: [{ place: 1 as const, votes: 5, nomineeIds: ['ana'] }] };
const bia = { places: [{ place: 1 as const, votes: 6, nomineeIds: ['bia'] }], staleSince: 1_000_000 };

test('a kept result is found again, with the age of its Votes, also one without Places', () => {
  const storage = fakeStorage();
  resultStore(storage, 'gala').keep('risada', bia);
  resultStore(storage, 'gala').keep('karaoke', { places: [] });
  assert.deepEqual(resultStore(storage, 'gala').load(), { risada: bia, karaoke: { places: [] } });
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

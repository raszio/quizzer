import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showResults } from './results.ts';

/** Like the browser's localStorage, which keeps only text. */
function fakeStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const ana = [{ place: 1 as const, votes: 5, nomineeIds: ['ana'] }];
const bia = [{ place: 1 as const, votes: 6, nomineeIds: ['bia'] }];

test('a kept result is found again, also one without Places', () => {
  const storage = fakeStorage();
  showResults(storage, 'gala').keep('risada', ana);
  showResults(storage, 'gala').keep('karaoke', []);
  assert.deepEqual(showResults(storage, 'gala').load(), { risada: ana, karaoke: [] });
});

test('the first result of a Contest stays, whatever comes later', () => {
  const results = showResults(fakeStorage(), 'gala');
  results.keep('risada', ana);
  results.keep('risada', bia);
  assert.deepEqual(results.load(), { risada: ana });
});

test('clearing removes the results of this Event only, and a new one can be kept', () => {
  const storage = fakeStorage();
  const results = showResults(storage, 'gala');
  results.keep('risada', ana);
  showResults(storage, 'exemplo').keep('risada', bia);
  results.clear();
  assert.deepEqual(results.load(), {});
  assert.deepEqual(showResults(storage, 'exemplo').load(), { risada: bia });
  results.keep('risada', bia);
  assert.deepEqual(results.load(), { risada: bia });
});

test('unreadable content counts as no results', () => {
  assert.deepEqual(showResults({ ...fakeStorage(), getItem: () => '{oops' }, 'gala').load(), {});
});

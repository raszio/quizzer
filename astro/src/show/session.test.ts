import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showSession } from './session.ts';

/** Like the browser's sessionStorage, which keeps only text. */
function fakeStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const data = { event: { id: 'gala', title: 'Gala', closesAt: '2036-12-31T23:30:00-03:00' }, contests: [], guestCount: 30 };

test('a reload finds the password, the data and the step', () => {
  const storage = fakeStorage();
  showSession(storage, 'gala').save({ password: 'segredo', data });
  showSession(storage, 'gala').save({ stepId: 'closing' });
  assert.deepEqual(showSession(storage, 'gala').load(), { password: 'segredo', data, stepId: 'closing' });
});

test('nothing is stored at first, nor after clearing', () => {
  const session = showSession(fakeStorage(), undefined);
  assert.deepEqual(session.load(), {});
  session.save({ password: 'segredo' });
  session.clear();
  assert.deepEqual(session.load(), {});
});

test('Events do not mix, nor does the active Event with a named one', () => {
  const storage = fakeStorage();
  showSession(storage, 'gala').save({ stepId: 'closing' });
  assert.deepEqual(showSession(storage, 'exemplo').load(), {});
  assert.deepEqual(showSession(storage, undefined).load(), {});
});

test('unreadable content counts as nothing stored', () => {
  assert.deepEqual(showSession({ ...fakeStorage(), getItem: () => '{oops' }, 'gala').load(), {});
});

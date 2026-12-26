import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonStore } from './storage.ts';
import { blockedStorage, fakeStorage } from './testing/fake-storage.ts';

test('a saved value is found again after a reload, under its own key', () => {
  const storage = fakeStorage();
  const store = jsonStore(storage, 'a', { step: 0 });
  assert.deepEqual(store.load(), { step: 0 });
  store.save({ step: 2 });
  assert.deepEqual(jsonStore(storage, 'a', { step: 0 }).load(), { step: 2 });
  assert.deepEqual(jsonStore(storage, 'b', { step: 0 }).load(), { step: 0 });
  store.clear();
  assert.deepEqual(jsonStore(storage, 'a', { step: 0 }).load(), { step: 0 });
});

test('unreadable content counts as nothing stored', () => {
  const storage = fakeStorage();
  storage().setItem('a', '{oops');
  assert.equal(jsonStore(storage, 'a', 'nada').load(), 'nada');
});

test('when the storage is full or blocked, the value is kept in memory', () => {
  for (const storage of [fakeStorage({ full: true }), blockedStorage]) {
    const store = jsonStore<string | null>(storage, 'a', null);
    assert.equal(store.load(), null);
    store.save('um');
    store.save('dois');
    assert.equal(store.load(), 'dois');
    store.clear();
    assert.equal(store.load(), null);
  }
});

test('a value that does not fit wins over the older one in the storage', () => {
  const storage = fakeStorage();
  const items = storage();
  let full = false;
  const store = jsonStore(() => ({
    ...items,
    setItem(key: string, value: string) {
      if (full) throw new Error('full');
      items.setItem(key, value);
    },
  }), 'a', '');
  store.save('velho');
  full = true;
  store.save('novo');
  assert.equal(store.load(), 'novo');
  full = false;
  store.save('mais novo');
  assert.equal(jsonStore(storage, 'a', '').load(), 'mais novo');
});

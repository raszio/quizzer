import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directionOfKey } from './controls.ts';

const press = (key: string, extra = {}) =>
  directionOfKey({ key, repeat: false, altKey: false, ctrlKey: false, metaKey: false, ...extra });

test('right arrow, space and Page Down go forward', () => {
  for (const key of ['ArrowRight', ' ', 'PageDown']) assert.equal(press(key), 1, key);
});

test('left arrow and Page Up go back', () => {
  for (const key of ['ArrowLeft', 'PageUp']) assert.equal(press(key), -1, key);
});

test('other keys and browser shortcuts do nothing', () => {
  assert.equal(press('a'), null);
  assert.equal(press('ArrowLeft', { altKey: true }), null);
  assert.equal(press('PageDown', { ctrlKey: true }), null);
  assert.equal(press('ArrowRight', { metaKey: true }), null);
});

test('a key held down moves only once', () => {
  assert.equal(press('ArrowRight', { repeat: true }), null);
});

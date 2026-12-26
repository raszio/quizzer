import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialOf } from './text.ts';

test('the initial is the first letter of the name, in upper case', () => {
  assert.equal(initialOf('  ágata'), 'Á');
  assert.equal(initialOf('🎉 Festa'), '🎉');
  assert.equal(initialOf(''), '');
});

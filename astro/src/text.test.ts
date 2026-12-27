import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialOf, matchesSearch } from './text.ts';

test('the initial is the first letter of the name, in upper case', () => {
  assert.equal(initialOf('  ágata'), 'Á');
  assert.equal(initialOf('🎉 Festa'), '🎉');
  assert.equal(initialOf(''), '');
});

test('a search ignores accents, capitals and the order of the words', () => {
  assert.ok(matchesSearch('Lelê', 'lele'));
  assert.ok(matchesSearch('Bárbara e Cota', 'COTA bar'));
  assert.ok(matchesSearch('Ana Luiza', '  '));
  assert.ok(!matchesSearch('Ana Luiza', 'ana lopes'));
});

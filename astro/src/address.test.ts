import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventIdIn } from './address.ts';

test('the address can name an Event', () => {
  assert.equal(eventIdIn('https://awards.davi.dev.br/show?event=%20exemplo%20'), 'exemplo');
  assert.equal(eventIdIn('https://awards.davi.dev.br/?event='), undefined);
  assert.equal(eventIdIn('https://awards.davi.dev.br/'), undefined);
});

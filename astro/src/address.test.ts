import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventIdIn, votingUrl } from './address.ts';

test('the address can name an Event', () => {
  assert.equal(eventIdIn('https://awards.davi.dev.br/show?event=%20exemplo%20'), 'exemplo');
  assert.equal(eventIdIn('https://awards.davi.dev.br/?event='), undefined);
  assert.equal(eventIdIn('https://awards.davi.dev.br/'), undefined);
});

test('the voting page is at the root of the site that shows the Show', () => {
  assert.equal(votingUrl('https://awards.davi.dev.br/show'), 'https://awards.davi.dev.br/');
});

test('a Show of another Event leads to the voting of that Event', () => {
  assert.equal(votingUrl('https://awards.davi.dev.br/show?event=exemplo#x'), 'https://awards.davi.dev.br/?event=exemplo');
  assert.equal(votingUrl('https://awards.davi.dev.br/show?event=a%26b'), 'https://awards.davi.dev.br/?event=a%26b');
});

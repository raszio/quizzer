import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isVotingOpen, votingUrl } from './voting.ts';

const closesAt = '2026-12-31T23:30:00-03:00';

test('voting is open until the closing time and closed from that moment on', () => {
  assert.equal(isVotingOpen(closesAt, Date.parse('2027-01-01T02:29:59Z')), true);
  assert.equal(isVotingOpen(closesAt, Date.parse('2027-01-01T02:30:00Z')), false);
});

test('a closing time that cannot be read counts as closed, as in N8N', () => {
  assert.equal(isVotingOpen('amanhã', 0), false);
});

test('the voting page is at the root of the site that shows the Show', () => {
  assert.equal(votingUrl('https://awards.davi.dev.br/show', undefined), 'https://awards.davi.dev.br/');
});

test('a Show of another Event leads to the voting of that Event', () => {
  assert.equal(votingUrl('https://awards.davi.dev.br/show?event=exemplo#x', 'exemplo'), 'https://awards.davi.dev.br/?event=exemplo');
  assert.equal(votingUrl('https://awards.davi.dev.br/show', 'a&b'), 'https://awards.davi.dev.br/?event=a%26b');
});

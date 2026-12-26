import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fill, fillAll } from './fill.ts';

test('tokens are replaced by their values', () => {
  assert.equal(fill('Até {accounts} contas no plano de {storage}.', { accounts: 10, storage: '10 GB' }), 'Até 10 contas no plano de 10 GB.');
});

test('a token can appear more than once, and text without tokens is kept', () => {
  assert.equal(fill('{n} + {n}', { n: 2 }), '2 + 2');
  assert.equal(fill('Sem fidelidade.', {}), 'Sem fidelidade.');
});

test('an unknown token fails, naming the ones the text can use', () => {
  assert.throws(() => fill('Preço: {price}', { monthly: 'R$ 64' }), /\{price\}.*\{monthly\}/);
});

test('fillAll fills every text of the copy, keeping late tokens only under the fields that use them', () => {
  const copy = { title: 'De {price}', items: [{ text: '{accounts} contas' }], plans: { signUp: 'Quero o {plan}' }, count: 3 };
  assert.deepEqual(fillAll(copy, { price: 'R$ 64', accounts: 3 }, { plans: ['plan'] }), {
    title: 'De R$ 64',
    items: [{ text: '3 contas' }],
    plans: { signUp: 'Quero o {plan}' },
    count: 3,
  });
  assert.throws(() => fillAll(copy, { price: 'R$ 64', accounts: 3 }), /\{plan\}/);
  // A late token outside its field is an unknown token, not text left for the visitor.
  assert.throws(() => fillAll({ ...copy, title: 'Plano {plan}' }, { price: 'R$ 64', accounts: 3 }, { plans: ['plan'] }), /\{plan\} in "Plano \{plan\}"/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HostError, Result, ShowData } from '../n8n/client.ts';
import { fakeStorage } from '../testing/fake-storage.ts';
import { sessionStore, signIn } from './session.ts';

const data: ShowData = {
  now: '2026-12-31T20:00:00.000Z',
  event: { id: 'gala', title: 'Gala', closesAt: '2026-12-31T23:30:00-03:00' }, contests: [], guestCount: 30,
};

test('a reload finds the password, the data and the step', () => {
  const storage = fakeStorage();
  sessionStore(storage, 'gala').save({ password: 'segredo', data });
  sessionStore(storage, 'gala').save({ stepId: 'closing' });
  assert.deepEqual(sessionStore(storage, 'gala').load(), { password: 'segredo', data, stepId: 'closing' });
});

test('Events do not mix, nor does the active Event with a named one', () => {
  const storage = fakeStorage();
  sessionStore(storage, 'gala').save({ stepId: 'closing' });
  assert.deepEqual(sessionStore(storage, 'exemplo').load(), {});
  assert.deepEqual(sessionStore(storage, undefined).load(), {});
});

/** A tab in the middle of the Show, and an N8N that gives this answer. */
function setup(answer: Result<ShowData, HostError>) {
  const session = sessionStore(fakeStorage(), 'gala');
  session.save({ password: 'segredo', data, clockOffset: 5000, stepId: 'closing' });
  const requests: object[] = [];
  const show = async (...request: object[]) => {
    requests.push(...request);
    return answer;
  };
  const clock = () => Date.parse(data.now) - 7000;
  return { session, requests, signIn: (password: string) => signIn({ n8n: { show }, session, eventId: 'gala', clock }, password) };
}
const refuse = (code: HostError['code']) => ({ ok: false, error: { code } }) as const;

test('signing in loads the data, notes the clock of N8N, and keeps both for a reload', async () => {
  const fresh = { ...data, guestCount: 31 };
  const { session, requests, signIn } = setup({ ok: true, data: fresh });
  assert.deepEqual(await signIn('nova'), { ok: true, data: { data: fresh, clockOffset: 7000 } });
  assert.deepEqual(session.load(), { password: 'nova', data: fresh, clockOffset: 7000, stepId: 'closing' });
  assert.deepEqual(requests[0], { password: 'nova', eventId: 'gala' });
});

test('a reload while N8N does not answer goes on with the stored data, after 4 seconds', async () => {
  const { requests, signIn } = setup(refuse('unavailable'));
  assert.deepEqual(await signIn('segredo'), { ok: true, data: { data, clockOffset: 5000 } });
  assert.deepEqual(requests[1], { timeoutMs: 4000 });
});

test('the stored data does not open the Show with another password', async () => {
  const { signIn } = setup(refuse('unavailable'));
  assert.deepEqual(await signIn('chute'), refuse('unavailable'));
});

test('after a refusal the Host types the password again and returns to the same step', async () => {
  const { session, signIn } = setup(refuse('wrong_password'));
  assert.deepEqual(await signIn('segredo'), refuse('wrong_password'));
  assert.equal(session.load().password, undefined);
  assert.equal(session.load().stepId, 'closing');
  assert.deepEqual(await signIn('segredo'), refuse('wrong_password'));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isVotingOpen, readClosing, watchClosing, type Closing } from './closing.ts';

const CLOSES = '2026-12-31T23:30:00-03:00';
const LATER = '2027-01-01T00:30:00-03:00';
const at = (time: string) => Date.parse(time);

test('voting is open until the closing time and closed from that moment on', () => {
  assert.equal(isVotingOpen(CLOSES, at('2027-01-01T02:29:59Z')), true);
  assert.equal(isVotingOpen(CLOSES, at('2027-01-01T02:30:00Z')), false);
});

test('a closing time that cannot be read counts as closed', () => {
  assert.equal(isVotingOpen('amanhã', 0), false);
});

/** A device whose clock is `fastBy` milliseconds ahead of N8N, and an N8N whose closing time can change or that can fail. */
function setup({ now = '2026-12-31T23:00:00-03:00', fastBy = 0 } = {}) {
  const n8n = { time: at(now), closesAt: CLOSES, fails: false, asked: 0 };
  const clock = () => n8n.time + fastBy;
  const answer = () => readClosing({ event: { closesAt: n8n.closesAt }, now: new Date(n8n.time).toISOString() }, clock);
  const closing = watchClosing(answer(), async (): Promise<Closing | null> => {
    n8n.asked++;
    return n8n.fails ? null : answer();
  }, clock);
  return { n8n, closing };
}

test('the closing time is judged by the clock of N8N, not by the one of the device', async () => {
  const hour = 3_600_000;
  for (const fastBy of [24 * hour, -24 * hour]) {
    const { n8n, closing } = setup({ fastBy });
    assert.equal(closing.isOpen(), true);
    assert.equal(await closing.check(), false);
    assert.equal(n8n.asked, 0, 'nothing to ask before the closing time');
    n8n.time = at(CLOSES);
    assert.equal(await closing.check(), true);
    assert.equal(closing.isOpen(), false);
  }
});

test('a closing time that was extended meanwhile keeps voting open', async () => {
  const { n8n, closing } = setup();
  n8n.closesAt = LATER;
  n8n.time = at(CLOSES);
  assert.equal(await closing.check(), false);
  assert.equal(closing.isOpen(), true);
  await closing.check();
  assert.equal(n8n.asked, 1, 'the new closing time is known now');
  n8n.time = at(LATER);
  assert.equal(await closing.check(), true);
  assert.equal(closing.isOpen(), false);
});

test('when N8N does not answer, voting stays open and N8N is asked again after a while', async () => {
  const { n8n, closing } = setup();
  n8n.time = at(CLOSES);
  n8n.fails = true;
  assert.equal(await closing.check(), false);
  assert.equal(closing.isOpen(), true);
  n8n.fails = false;
  n8n.time += 1000;
  await closing.check();
  assert.equal(n8n.asked, 1, 'not every second');
  n8n.time += 15_000;
  assert.equal(await closing.check(), true);
  assert.equal(closing.isOpen(), false);
});

test('only one question is on its way at a time', async () => {
  const { n8n, closing } = setup();
  n8n.time = at(CLOSES);
  await Promise.all([closing.check(), closing.check()]);
  assert.equal(n8n.asked, 1);
});

test('closed voting is only checked on request, and can open again', async () => {
  const { n8n, closing } = setup();
  closing.close();
  assert.equal(closing.isOpen(), false);
  await closing.check();
  assert.equal(n8n.asked, 0);
  assert.equal(await closing.check({ again: true }), true);
  assert.equal(closing.isOpen(), true);
});

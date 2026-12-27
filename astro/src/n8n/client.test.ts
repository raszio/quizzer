import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import { createN8nClient, type N8nClient } from './client.ts';
import { startMock, type Mock } from './mock/server.ts';

const ANA = '11900000001';
const PASSWORD = 'senha-de-exemplo';
const unavailable = { ok: false, error: { code: 'unavailable' } };

let mock: Mock;
let n8n: N8nClient;
before(async () => {
  mock = await startMock({ port: 0 });
  n8n = createN8nClient(mock.baseUrl);
});
beforeEach(() => mock.control({ reset: true }));
after(() => mock.close());

/** Runs `use` against a server that gives every request the same answer, and returns the requests. */
async function withServer(status: number, answer: string, use: (baseUrl: string) => Promise<void>) {
  const requests: { url: string; body: string }[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push({ url: req.url!, body });
    res.writeHead(status).end(answer);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}/webhook`);
  } finally {
    server.close();
    server.closeAllConnections();
  }
  return requests;
}

test('a Guest is identified in the active Event when no Event is given', async () => {
  const result = await n8n.identify({ phone: ANA });
  assert.ok(result.ok);
  assert.equal(result.data.guest.firstName, 'Ana');
  assert.equal(result.data.event.id, 'gala');
  assert.deepEqual(result.data.contests.map((c) => c.id), ['gala-risada', 'gala-atraso', 'gala-karaoke', 'gala-churrasco']);
  assert.deepEqual(result.data.votes, []);
});

test('an Event ID opens that Event', async () => {
  const result = await n8n.identify({ phone: ANA, eventId: 'exemplo-fechado' });
  assert.ok(result.ok);
  assert.equal(result.data.event.id, 'exemplo-fechado');
});

test('refusals come back as their error code', async () => {
  assert.deepEqual(await n8n.identify({ phone: '11900000099' }), { ok: false, error: { code: 'guest_not_found' } });
  assert.deepEqual(await n8n.show({ password: 'errada' }), { ok: false, error: { code: 'wrong_password' } });
  assert.deepEqual(await n8n.votes({ password: PASSWORD, eventId: 'outro' }), { ok: false, error: { code: 'event_not_found' } });
});

test('a stored Vote shows up the next time the Guest is identified', async () => {
  const vote = { contestId: 'gala-risada', nomineeId: 'gala-risada-hugo' };
  assert.deepEqual(await n8n.vote({ phone: ANA, eventId: 'gala', votes: [vote] }), { ok: true, data: { results: [{ vote }] } });
  const again = await n8n.identify({ phone: ANA });
  assert.ok(again.ok);
  assert.deepEqual(again.data.votes, [vote]);
});

test('a second Vote for another Nominee is refused with the stored one', async () => {
  const vote = { contestId: 'gala-risada', nomineeId: 'gala-risada-hugo' };
  await n8n.vote({ phone: ANA, eventId: 'gala', votes: [vote] });
  assert.deepEqual(
    await n8n.vote({ phone: ANA, eventId: 'gala', votes: [{ contestId: 'gala-risada', nomineeId: 'gala-risada-zeca' }] }),
    { ok: true, data: { results: [{ error: 'already_voted', vote }] } },
  );
});

test('a Vote whose answer got lost can be sent again, and is stored once', async () => {
  const vote = { contestId: 'gala-karaoke', nomineeId: 'gala-karaoke-gabi' };
  mock.control({ delayMs: 300 });
  assert.deepEqual(await n8n.vote({ phone: ANA, eventId: 'gala', votes: [vote] }, { timeoutMs: 50 }), unavailable);
  mock.control({ delayMs: 0 });
  assert.deepEqual(await n8n.vote({ phone: ANA, eventId: 'gala', votes: [vote] }), { ok: true, data: { results: [{ vote }] } });
  const all = await n8n.votes({ password: PASSWORD, eventId: 'gala' });
  assert.ok(all.ok);
  assert.equal(all.data.votes.filter((v) => v.contestId === 'gala-karaoke').length, 1);
});

test('a late Vote is refused with the closing time', async () => {
  mock.control({ now: '2037-01-01T00:00:00-03:00' });
  assert.deepEqual(
    await n8n.vote({ phone: ANA, eventId: 'gala', votes: [{ contestId: 'gala-risada', nomineeId: 'gala-risada-hugo' }] }),
    { ok: true, data: { results: [{ error: 'voting_closed', closesAt: '2036-12-31T23:30:00-03:00' }] } },
  );
});

test('the Host gets the Contests, the number of Guests and the Votes', async () => {
  const show = await n8n.show({ password: PASSWORD });
  assert.ok(show.ok);
  assert.equal(show.data.guestCount, 30);
  assert.equal(show.data.guestNames?.length, 30);
  assert.equal(show.data.contests.length, 4);
  const votes = await n8n.votes({ password: PASSWORD, eventId: show.data.event.id });
  assert.ok(votes.ok);
  assert.deepEqual(Object.keys(votes.data.votes[0]).sort(), ['contestId', 'guestId', 'nomineeId', 'votedAt']);
});

test('a failure in N8N, a stopped N8N and a missing address are all "unavailable"', async () => {
  mock.control({ fail: ['identify'] });
  assert.deepEqual(await n8n.identify({ phone: ANA }), unavailable);
  assert.deepEqual(await createN8nClient('http://127.0.0.1:1/webhook').identify({ phone: ANA }), unavailable);
  assert.deepEqual(await createN8nClient(undefined).identify({ phone: ANA }), unavailable);
});

test('an answer outside the contract never counts as success', async () => {
  const vote = { phone: ANA, eventId: 'gala', votes: [{ contestId: 'gala-risada', nomineeId: 'gala-risada-hugo' }] };
  // N8N sends the first when a workflow ends without responding.
  for (const answer of ['{"message":"Workflow executed successfully"}', '', '<html></html>', 'null', '{"error":"novo_erro"}',
    '{"results":[]}', '{"results":[{"error":"novo_erro"}]}', '{"results":[{}]}']) {
    await withServer(200, answer, async (baseUrl) => {
      const client = createN8nClient(baseUrl);
      assert.deepEqual(await client.vote(vote), unavailable, answer);
      assert.deepEqual(await client.identify({ phone: ANA }), unavailable, answer);
      assert.deepEqual(await client.show({ password: PASSWORD }), unavailable, answer);
      assert.deepEqual(await client.votes({ password: PASSWORD, eventId: 'gala' }), unavailable, answer);
    });
  }
});

test('Identify and Show say what time it is in N8N, and without a readable time they do not count', async () => {
  mock.control({ now: '2036-12-31T23:00:00-03:00' });
  const [identified, show] = await Promise.all([n8n.identify({ phone: ANA }), n8n.show({ password: PASSWORD })]);
  assert.ok(identified.ok && show.ok);
  assert.equal(identified.data.now, '2037-01-01T02:00:00.000Z');
  assert.equal(show.data.now, '2037-01-01T02:00:00.000Z');

  for (const now of [undefined, 'agora']) {
    await withServer(200, JSON.stringify({ ...show.data, ...identified.data, now }), async (baseUrl) => {
      assert.deepEqual(await createN8nClient(baseUrl).identify({ phone: ANA }), unavailable);
      assert.deepEqual(await createN8nClient(baseUrl).show({ password: PASSWORD }), unavailable);
    });
  }
});

test('the time limit also covers an answer that starts and then stops', async () => {
  const server = createServer((_, res) => void res.writeHead(200).write('{"votes": ['));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const client = createN8nClient(`http://127.0.0.1:${(server.address() as AddressInfo).port}/webhook`);
    assert.deepEqual(await client.votes({ password: PASSWORD, eventId: 'gala' }, { timeoutMs: 100 }), unavailable);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test('it works in Safari before version 16, which has no AbortSignal.timeout', async (t) => {
  t.mock.method(AbortSignal, 'timeout', () => { throw new TypeError('AbortSignal.timeout is not a function'); });
  assert.equal((await n8n.identify({ phone: ANA })).ok, true);
});

test('phone and password travel in the body, not in the address, with or without a slash after the base URL', async () => {
  const requests = await withServer(200, '{}', async (baseUrl) => {
    await createN8nClient(baseUrl).identify({ phone: ANA });
    await createN8nClient(`${baseUrl}/`).show({ password: PASSWORD });
  });
  assert.deepEqual(requests, [
    { url: '/webhook/awards-identify', body: JSON.stringify({ phone: ANA }) },
    { url: '/webhook/awards-show', body: JSON.stringify({ password: PASSWORD }) },
  ]);
});

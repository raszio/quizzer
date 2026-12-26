// What the later tickets need the sample data and the trouble settings to do.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createN8nClient, type N8nClient } from '../client.ts';
import { startMock, type Mock } from './server.ts';

const PASSWORD = 'senha-de-exemplo';
let mock: Mock;
let n8n: N8nClient;
before(async () => {
  mock = await startMock({ port: 0 });
  n8n = createN8nClient(mock.baseUrl);
});
beforeEach(() => mock.control({ reset: true }));
after(() => mock.close());

/** Votes per Nominee of each Contest, highest first, counting each Guest once. */
async function counts(): Promise<Record<string, number[]>> {
  const [show, votes] = await Promise.all([n8n.show({ password: PASSWORD }), n8n.votes({ password: PASSWORD, eventId: 'gala' })]);
  assert.ok(show.ok && votes.ok);
  return Object.fromEntries(show.data.contests.map(({ id, nominees }) => {
    const first = new Map<string, string>();
    for (const v of votes.data.votes) if (v.contestId === id && !first.has(v.guestId)) first.set(v.guestId, v.nomineeId);
    return [id, nominees.map((n) => [...first.values()].filter((choice) => choice === n.id).length).sort((a, b) => b - a)];
  }));
}

test('the active Event has a tie, a Contest with two voted Nominees and one with no Votes', async () => {
  assert.deepEqual(await counts(), {
    'gala-risada': [9, 9, 6, 4],
    'gala-atraso': [12, 7, 0],
    'gala-karaoke': [0, 0],
    'gala-churrasco': [10, 6, 4, 2, 1, 1, 1, 0],
  });
});

test('one Vote in the sample data is stored twice', async () => {
  const votes = await n8n.votes({ password: PASSWORD, eventId: 'gala' });
  assert.ok(votes.ok);
  const keys = votes.data.votes.map((v) => `${v.guestId} ${v.contestId}`);
  assert.equal(keys.length - new Set(keys).size, 1);
});

test('photos load, except the one that is missing on purpose', async () => {
  const show = await n8n.show({ password: PASSWORD });
  assert.ok(show.ok);
  const nominees = show.data.contests.flatMap((c) => c.nominees);
  const broken: string[] = [];
  for (const { id, photoUrl } of nominees) if (!(await fetch(photoUrl)).ok) broken.push(id);
  assert.deepEqual(broken, ['gala-churrasco-fabio']);
});

test('failure can be limited to some endpoints, and reset ends it', async () => {
  mock.control({ fail: ['votes'] });
  assert.equal((await n8n.votes({ password: PASSWORD, eventId: 'gala' })).ok, false);
  assert.equal((await n8n.show({ password: PASSWORD })).ok, true);
  mock.control({ reset: true });
  assert.equal((await n8n.votes({ password: PASSWORD, eventId: 'gala' })).ok, true);
});

test('settings can be changed over HTTP, and mistakes in them are reported', async () => {
  const send = (settings: string) => fetch(mock.baseUrl.replace('/webhook', '/mock'), { method: 'POST', body: settings });
  assert.equal((await send('{"delayMs": 200}')).status, 200);
  const start = Date.now();
  await n8n.show({ password: PASSWORD });
  assert.ok(Date.now() - start >= 190);
  for (const mistake of ['{"fail": ["vots"]}', '{"delay": 5}', '{"now": "amanhã"}', 'null', '{']) {
    assert.equal((await send(mistake)).status, 400, mistake);
  }
});

test('a browser on another address may call it', async () => {
  const preflight = await fetch(`${mock.baseUrl}/awards-vote`, {
    method: 'OPTIONS', headers: { Origin: 'http://localhost:4321', 'Access-Control-Request-Headers': 'content-type' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  assert.equal(preflight.headers.get('access-control-allow-headers'), 'content-type');
});

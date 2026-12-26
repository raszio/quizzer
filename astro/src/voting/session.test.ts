// Runs the voting page's session against the N8N mock, through the real client.
import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { createN8nClient } from '../n8n/client.ts';
import { startMock } from '../n8n/mock/server.ts';
import { createSession, type PhoneMemory, type View } from './session.ts';

const mock = await startMock({ port: 0 });
after(() => mock.close());
beforeEach(() => mock.control({ reset: true }));

/** What a phone keeps between visits. */
function phoneMemory(): PhoneMemory {
  let phone: string | null = null;
  return { load: () => phone, save: (value) => { phone = value; }, clear: () => { phone = null; } };
}

/** Opens the page; `views` is everything it has shown, oldest first. */
function visit({ memory = phoneMemory(), eventId }: { memory?: PhoneMemory; eventId?: string } = {}) {
  const views: View[] = [];
  const session = createSession({ n8n: createN8nClient(mock.baseUrl), memory, eventId, show: (view) => views.push(view) });
  return { session, views, now: () => views.at(-1)! };
}

test('a new Guest types a number, confirms the name and sees the Contests', async () => {
  const { session, views, now } = visit();
  await session.start();
  assert.deepEqual(now(), { name: 'phone', typed: '' });

  await session.submitPhone('+55 (11) 90000-0002');
  assert.deepEqual(now(), { name: 'confirm', firstName: 'Bruno' });

  session.confirm();
  const view = now();
  assert.ok(view.name === 'contests');
  assert.equal(view.phone, '11900000002');
  assert.equal(view.data.event.id, 'gala');
  assert.deepEqual(view.data.votes, [
    { contestId: 'gala-atraso', nomineeId: 'gala-atraso-bruno' },
    { contestId: 'gala-churrasco', nomineeId: 'gala-churrasco-ana' },
  ]);
  assert.deepEqual(views.map((v) => v.name), ['phone', 'loading', 'confirm', 'contests']);
});

test('an incomplete number is refused without asking N8N', async () => {
  const { session, views } = visit();
  await session.start();
  await session.submitPhone('90000-0001');
  assert.deepEqual(views.slice(1), [{ name: 'phone', typed: '90000-0001', problem: 'incomplete' }]);
});

test('a Guest who sees another name goes back to the number they typed', async () => {
  const memory = phoneMemory();
  const { session, now } = visit({ memory });
  await session.submitPhone('11 90000-0002');
  session.goBack();
  assert.deepEqual(now(), { name: 'phone', typed: '11 90000-0002' });
  session.confirm();
  assert.equal(now().name, 'phone');
  assert.equal(memory.load(), null);
});

test('a confirmed Guest goes straight to the Contests on the next visit', async () => {
  const memory = phoneMemory();
  const first = visit({ memory });
  await first.session.submitPhone('(11) 90000-0001');
  assert.equal(memory.load(), null, 'not before the name is confirmed');
  first.session.confirm();

  const second = visit({ memory });
  await second.session.start();
  assert.deepEqual(second.views.map((v) => v.name), ['loading', 'contests']);
});

test('changing the number forgets the Guest', async () => {
  const memory = phoneMemory();
  memory.save('11900000001');
  const { session, now } = visit({ memory });
  await session.start();
  session.changeNumber();
  assert.deepEqual(now(), { name: 'phone', typed: '' });

  const next = visit({ memory });
  await next.session.start();
  assert.equal(next.now().name, 'phone');
});

test('an unknown number can be corrected', async () => {
  const { session, now } = visit();
  await session.submitPhone('11 90000-0099');
  assert.deepEqual(now(), { name: 'phone', typed: '11 90000-0099', problem: 'not_found' });
  await session.submitPhone('11 90000-0001');
  assert.deepEqual(now(), { name: 'confirm', firstName: 'Ana' });
});

test('a remembered number that is not in this Event is reported, and stays remembered', async () => {
  const memory = phoneMemory();
  memory.save('11900000005');
  const { session, now } = visit({ memory, eventId: 'exemplo-fechado' });
  await session.start();
  assert.deepEqual(now(), { name: 'phone', typed: '11900000005', problem: 'not_found' });
  assert.equal(memory.load(), '11900000005');
});

test('an Event ID opens that Event, and an unknown one is reported', async () => {
  const closed = visit({ eventId: 'exemplo-fechado' });
  await closed.session.submitPhone('11900000001');
  closed.session.confirm();
  const view = closed.now();
  assert.ok(view.name === 'contests');
  assert.equal(view.data.event.id, 'exemplo-fechado');

  const unknown = visit({ eventId: 'outro' });
  await unknown.session.submitPhone('11900000001');
  assert.deepEqual(unknown.now(), { name: 'event_not_found' });
});

test('when N8N does not answer, a retry continues where the Guest was', async () => {
  const memory = phoneMemory();
  const first = visit({ memory });
  mock.control({ fail: true });
  await first.session.submitPhone('11900000001');
  assert.deepEqual(first.now(), { name: 'unavailable' });
  await first.session.retry();
  assert.deepEqual(first.now(), { name: 'unavailable' });
  mock.control({ fail: false });
  await first.session.retry();
  assert.deepEqual(first.now(), { name: 'confirm', firstName: 'Ana' });
  first.session.confirm();

  mock.control({ fail: true });
  const second = visit({ memory });
  await second.session.start();
  assert.deepEqual(second.now(), { name: 'unavailable' });
  mock.control({ fail: false });
  await second.session.retry();
  assert.equal(second.now().name, 'contests');
});

test('a second request while one is running is ignored', async () => {
  const { session, views } = visit();
  await Promise.all([session.submitPhone('11900000001'), session.submitPhone('11900000001')]);
  assert.deepEqual(views.map((v) => v.name), ['loading', 'confirm']);
});

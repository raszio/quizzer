// Runs the voting page's session against the N8N mock, through the real client.
import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { createN8nClient, type CallOptions } from '../n8n/client.ts';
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

interface Visit {
  memory?: PhoneMemory;
  eventId?: string;
  /** The phone's clock, in milliseconds. */
  clock?: () => number;
  voteOptions?: CallOptions;
}

/** Opens the page; `views` is everything it has shown, oldest first, and `sent` the Votes sent to N8N. */
function visit({ memory = phoneMemory(), eventId, clock, voteOptions }: Visit = {}) {
  const views: View[] = [];
  const sent: string[] = [];
  const client = createN8nClient(mock.baseUrl);
  const session = createSession({
    n8n: {
      identify: client.identify,
      vote: (request) => {
        sent.push(request.nomineeId);
        return client.vote(request, voteOptions);
      },
    },
    memory, eventId, now: clock, show: (view) => views.push(view),
  });
  return { session, views, sent, now: () => views.at(-1)! };
}

/** Opens the page as a Guest who confirmed their name before: Ana, who has no Votes, unless told otherwise. */
async function visitContests({ phone = '11900000001', ...options }: Visit & { phone?: string } = {}) {
  const memory = phoneMemory();
  memory.save(phone);
  const opened = visit({ memory, ...options });
  await opened.session.start();
  const contests = () => {
    const view = opened.now();
    assert.ok(view.name === 'contests', `the page shows ${view.name}`);
    return view;
  };
  contests();
  return { ...opened, contests, voteIn: (contestId: string) => contests().data.votes.find((v) => v.contestId === contestId)?.nomineeId };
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

test('a Guest chooses a Nominee, confirms, and the Vote is stored', async () => {
  const { session, contests, voteIn, sent } = await visitContests();
  assert.equal(contests().remaining, 4);
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  const ballot = contests().ballot!;
  assert.deepEqual([ballot.status, ballot.contest.title, ballot.nominee.name], ['confirm', 'Karaokê de Ouro', 'Gabi']);
  assert.deepEqual(sent, [], 'nothing is sent before the confirmation');

  const sending = session.sendVote();
  assert.equal(contests().ballot?.status, 'sending');
  assert.equal(voteIn('gala-karaoke'), undefined, 'not cast before N8N answers');
  await sending;
  assert.equal(contests().ballot, null);
  assert.equal(voteIn('gala-karaoke'), 'gala-karaoke-gabi');
  assert.equal(contests().remaining, 3);

  const reloaded = await visitContests();
  assert.equal(reloaded.voteIn('gala-karaoke'), 'gala-karaoke-gabi');
  assert.equal(reloaded.contests().remaining, 3);
});

test('a double tap sends one Vote', async () => {
  const { session, contests, sent } = await visitContests();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  await Promise.all([session.sendVote(), session.sendVote()]);
  await session.sendVote();
  assert.deepEqual(sent, ['gala-karaoke-gabi']);
  assert.equal(contests().data.votes.length, 1);
});

test('a Vote can be cancelled until it is sent, and not changed after it is stored', async () => {
  const { session, contests, voteIn, sent } = await visitContests();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  session.cancelVote();
  assert.equal(contests().ballot, null);
  await session.sendVote();
  assert.deepEqual(sent, []);

  session.choose('gala-karaoke', 'gala-karaoke-paulo');
  const sending = session.sendVote();
  session.cancelVote();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  assert.equal(contests().ballot?.status, 'sending', 'neither works while it is being sent');
  await sending;
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  assert.equal(contests().ballot, null);
  assert.equal(voteIn('gala-karaoke'), 'gala-karaoke-paulo');
});

test('when N8N does not answer, the Vote is not shown as cast and can be sent again', async () => {
  const { session, contests, voteIn } = await visitContests();
  mock.control({ fail: ['vote'] });
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  await session.sendVote();
  assert.equal(contests().ballot?.status, 'unanswered');
  assert.equal(voteIn('gala-karaoke'), undefined);
  assert.equal(contests().remaining, 4);

  mock.control({ fail: false });
  await session.sendVote();
  assert.equal(contests().ballot, null);
  assert.equal(voteIn('gala-karaoke'), 'gala-karaoke-gabi');
});

test('a Vote that was stored without the answer arriving succeeds when sent again', async () => {
  const { session, contests, voteIn } = await visitContests({ voteOptions: { timeoutMs: 100 } });
  mock.control({ delayMs: 300 });
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  await session.sendVote();
  assert.equal(contests().ballot?.status, 'unanswered');

  mock.control({ delayMs: 0 });
  await session.sendVote();
  assert.equal(voteIn('gala-karaoke'), 'gala-karaoke-gabi');
  assert.deepEqual(contests().earlier, [], 'it is this same Vote');
});

test('an earlier Vote from another device is shown instead of the new one', async () => {
  const { session, contests, voteIn } = await visitContests();
  const other = await visitContests();
  other.session.choose('gala-karaoke', 'gala-karaoke-paulo');
  await other.session.sendVote();

  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  await session.sendVote();
  assert.equal(contests().ballot, null);
  assert.equal(voteIn('gala-karaoke'), 'gala-karaoke-paulo');
  assert.deepEqual(contests().earlier, ['gala-karaoke']);
  assert.equal(contests().remaining, 3);
});

test('an answer that arrives after the number changed is not shown to the next Guest', async () => {
  const { session, voteIn, now } = await visitContests();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  const sending = session.sendVote();
  session.changeNumber();
  await sending;
  assert.equal(now().name, 'phone');
  await session.submitPhone('11900000002');
  session.confirm();
  assert.equal(voteIn('gala-karaoke'), undefined);
});

test('a Vote N8N cannot accept is reported as not stored', async () => {
  const { session, contests, voteIn } = await visitContests();
  contests().data.contests.find(({ id }) => id === 'gala-karaoke')!.nominees[0].id = 'removido';
  session.choose('gala-karaoke', 'removido');
  await session.sendVote();
  assert.equal(contests().ballot?.status, 'refused');
  assert.equal(voteIn('gala-karaoke'), undefined);
});

const CLOSES_AT = Date.parse('2036-12-31T23:30:00-03:00');

test('voting is closed from the closing time on, also while the page is open', async () => {
  let time = CLOSES_AT - 1;
  const { session, contests, views, sent } = await visitContests({ clock: () => time });
  assert.equal(contests().closed, false);
  const shown = views.length;
  session.checkClosing();
  assert.equal(views.length, shown, 'nothing changed');

  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  time = CLOSES_AT;
  session.checkClosing();
  assert.equal(contests().closed, true);
  assert.equal(contests().ballot?.status, 'late', 'the Guest learns why the confirmation is gone');
  await session.sendVote();
  assert.deepEqual(sent, []);
  session.cancelVote();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  assert.equal(contests().ballot, null);

  assert.equal((await visitContests({ clock: () => time })).contests().closed, true);
  const past = await visitContests({ eventId: 'exemplo-fechado' });
  assert.equal(past.contests().closed, true);
});

test('a Vote that N8N refuses as late closes voting', async () => {
  const { session, contests, voteIn } = await visitContests();
  mock.control({ now: '2036-12-31T23:30:00-03:00' });
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  await session.sendVote();
  assert.equal(contests().closed, true);
  assert.equal(contests().ballot?.status, 'late');
  assert.equal(voteIn('gala-karaoke'), undefined);
});

test('a Vote whose answer was lost before the closing time can still be checked after it', async () => {
  let time = CLOSES_AT - 1;
  const { session, contests, voteIn } = await visitContests({ clock: () => time, voteOptions: { timeoutMs: 100 } });
  mock.control({ delayMs: 300, now: '2036-12-31T23:29:59-03:00' });
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  await session.sendVote();

  time = CLOSES_AT;
  mock.control({ delayMs: 0, now: '2036-12-31T23:30:00-03:00' });
  session.checkClosing();
  assert.equal(contests().ballot?.status, 'unanswered');
  await session.sendVote();
  assert.equal(voteIn('gala-karaoke'), 'gala-karaoke-gabi');
  assert.equal(contests().ballot, null);
});

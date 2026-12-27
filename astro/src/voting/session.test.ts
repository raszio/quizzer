// Runs the voting page's session against the N8N mock, through the real client.
import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { createN8nClient, type CallOptions } from '../n8n/client.ts';
import { startMock } from '../n8n/mock/server.ts';
import { createSession, type Draft, type DraftMemory, type PhoneMemory, type View } from './session.ts';

const mock = await startMock({ port: 0 });
after(() => mock.close());
beforeEach(() => mock.control({ reset: true }));

/** One value that a phone keeps between visits. */
function kept<Value>() {
  let value: Value | null = null;
  return { load: () => value, save: (next: Value) => { value = next; }, clear: () => { value = null; } };
}
const phoneMemory = (): PhoneMemory => kept<string>();
const draftMemory = (): DraftMemory => kept<Draft>();

interface Visit {
  memory?: PhoneMemory;
  drafts?: DraftMemory;
  eventId?: string;
  /** The phone's clock, in milliseconds. */
  clock?: () => number;
  voteOptions?: CallOptions;
}

/** Opens the page; `views` is everything it has shown, oldest first, and `sent` the Votes of each request to N8N. */
function visit({ memory = phoneMemory(), drafts = draftMemory(), eventId, clock, voteOptions }: Visit = {}) {
  const views: View[] = [];
  const sent: string[][] = [];
  const client = createN8nClient(mock.baseUrl);
  const session = createSession({
    n8n: {
      identify: client.identify,
      vote: (request) => {
        sent.push(request.votes.map((vote) => vote.nomineeId));
        return client.vote(request, voteOptions);
      },
    },
    memory, drafts, eventId, now: clock, show: (view) => views.push(view),
  });
  return { session, views, sent, now: () => views.at(-1)! };
}

/** What N8N holds for a Guest in the active Event. */
async function storedVotes(phone = '11900000001') {
  const result = await createN8nClient(mock.baseUrl).identify({ phone });
  assert.ok(result.ok);
  return result.data.votes.map((vote) => vote.nomineeId).sort();
}

const SEALED: View = { name: 'sealed', firstName: 'Ana', earlier: 0 };

/** Opens the page as a Guest who confirmed their name before: Ana, who has no Votes yet. */
async function visitContests(options: Visit = {}) {
  const memory = phoneMemory();
  memory.save('11900000001');
  const opened = visit({ memory, ...options });
  await opened.session.start();
  const contests = () => {
    const view = opened.now();
    assert.ok(view.name === 'contests', `the page shows ${view.name}`);
    return view;
  };
  contests();
  return {
    ...opened, contests,
    /** Chooses these Nominees and confirms. */
    async send(...nomineeIds: string[]) {
      for (const id of nomineeIds) opened.session.choose(id.slice(0, id.lastIndexOf('-')), id);
      opened.session.review();
      await opened.session.send();
    },
    choiceIn: (contestId: string) => contests().choices.find((c) => c.contestId === contestId)?.nomineeId,
    voteIn: (contestId: string) => contests().data.votes.find((v) => v.contestId === contestId)?.nomineeId,
  };
}

test('a new Guest types a number, confirms the name and sees the Contests', async () => {
  const { session, views, now } = visit();
  await session.start();
  assert.deepEqual(now(), { name: 'phone', typed: '' });

  await session.submitPhone('+55 (11) 90000-0001');
  assert.deepEqual(now(), { name: 'confirm', firstName: 'Ana' });

  session.confirm();
  const view = now();
  assert.ok(view.name === 'contests');
  assert.equal(view.phone, '11900000001');
  assert.equal(view.data.event.id, 'gala');
  assert.deepEqual(view.data.votes, []);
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

const ALL = ['gala-risada-hugo', 'gala-atraso-olivia', 'gala-karaoke-gabi', 'gala-churrasco-ines'];

test('a Guest chooses in every Contest, confirms once, and all Votes are stored', async () => {
  const { session, contests, voteIn, sent, now } = await visitContests();
  assert.equal(contests().remaining, 4);
  for (const id of ALL) session.choose(id.slice(0, id.lastIndexOf('-')), id);
  assert.equal(contests().remaining, 0);
  assert.equal(contests().submission, null, 'no question before the end');
  session.review();
  assert.deepEqual(contests().submission, { status: 'confirm' });
  assert.deepEqual(sent, [], 'nothing is sent before the confirmation');

  const sending = session.send();
  assert.deepEqual(contests().submission, { status: 'sending' });
  assert.equal(voteIn('gala-karaoke'), undefined, 'not cast before N8N answers');
  await sending;
  assert.deepEqual(now(), SEALED);
  assert.deepEqual(sent, [ALL], 'one request with all Votes');
  assert.deepEqual(await storedVotes(), [...ALL].sort());
});

test('a Choice can be changed and taken back until it is sent', async () => {
  const { session, choiceIn, contests, send, now, sent } = await visitContests();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  session.choose('gala-karaoke', 'gala-karaoke-paulo');
  assert.equal(choiceIn('gala-karaoke'), 'gala-karaoke-paulo');
  session.choose('gala-karaoke', null);
  assert.equal(choiceIn('gala-karaoke'), undefined);
  assert.equal(contests().remaining, 4);
  session.review();
  assert.equal(contests().submission, null, 'there is nothing to send');

  await send('gala-karaoke-paulo');
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  assert.deepEqual(now(), SEALED, 'a Vote is final');
  assert.deepEqual(sent, [['gala-karaoke-paulo']]);
});

test('a sent envelope is final, also with Contests left blank, and shows no Contests or Votes on any device', async () => {
  const memory = phoneMemory();
  memory.save('11900000001');
  const { session, send, now, sent } = await visitContests();
  await send('gala-karaoke-gabi');
  assert.deepEqual(now(), SEALED);
  session.choose('gala-risada', 'gala-risada-hugo');
  session.review();
  await session.send();
  assert.deepEqual(now(), SEALED);
  assert.deepEqual(sent, [['gala-karaoke-gabi']]);

  const remembered = visit({ memory });
  await remembered.session.start();
  assert.deepEqual(remembered.views, [{ name: 'loading' }, SEALED]);

  const elsewhere = visit();
  await elsewhere.session.submitPhone('11900000001');
  elsewhere.session.confirm();
  assert.deepEqual(elsewhere.views, [{ name: 'loading' }, { name: 'confirm', firstName: 'Ana' }, SEALED]);
});

test('an envelope that was only partly stored stays open after a reload, until the rest is sent', async () => {
  const drafts = draftMemory();
  const first = await visitContests({ drafts });
  first.session.choose('gala-karaoke', 'gala-karaoke-gabi');
  first.session.choose('gala-risada', 'gala-risada-hugo');
  await createN8nClient(mock.baseUrl).vote({ phone: '11900000001', eventId: 'gala', votes: [{ contestId: 'gala-risada', nomineeId: 'gala-risada-hugo' }] });

  const second = await visitContests({ drafts });
  assert.equal(second.choiceIn('gala-karaoke'), 'gala-karaoke-gabi');
  second.session.review();
  await second.session.send();
  assert.deepEqual(second.now(), SEALED);
  assert.deepEqual(await storedVotes(), ['gala-karaoke-gabi', 'gala-risada-hugo']);
});

test('a Guest can go back from the confirmation without losing the Choices', async () => {
  const { session, choiceIn, contests, sent } = await visitContests();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  session.review();
  session.cancel();
  assert.equal(contests().submission, null);
  await session.send();
  assert.deepEqual(sent, []);
  assert.equal(choiceIn('gala-karaoke'), 'gala-karaoke-gabi');
});

test('while Votes are being sent nothing changes them, and a double tap sends each once', async () => {
  const { session, contests, choiceIn, now, sent } = await visitContests();
  session.choose('gala-karaoke', 'gala-karaoke-paulo');
  session.review();
  const sending = Promise.all([session.send(), session.send()]);
  session.cancel();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  assert.equal(contests().submission?.status, 'sending');
  assert.equal(choiceIn('gala-karaoke'), 'gala-karaoke-paulo');
  await sending;
  await session.send();
  assert.deepEqual(sent, [['gala-karaoke-paulo']]);
  assert.deepEqual(now(), SEALED);
});

test('Choices survive a reload, for the same Guest only', async () => {
  const drafts = draftMemory();
  const first = await visitContests({ drafts });
  first.session.choose('gala-karaoke', 'gala-karaoke-gabi');
  first.session.choose('gala-risada', 'gala-risada-hugo');

  const bruno = visit({ drafts });
  await bruno.session.submitPhone('11900000002');
  bruno.session.confirm();
  assert.deepEqual(bruno.now(), { ...SEALED, firstName: 'Bruno' }, 'the Choices of Ana do not open the envelope of Bruno');

  const other = await visitContests();
  await other.send('gala-risada-zeca');
  const second = await visitContests({ drafts });
  assert.equal(second.choiceIn('gala-karaoke'), 'gala-karaoke-gabi');
  assert.equal(second.choiceIn('gala-risada'), undefined, 'voted on another device meanwhile');

  second.session.changeNumber();
  assert.equal(drafts.load(), null);
});

test('when N8N does not answer, the Choices stay and can be sent again', async () => {
  const { session, contests, choiceIn, voteIn, send, now } = await visitContests();
  mock.control({ fail: ['vote'] });
  await send(...ALL);
  assert.deepEqual(contests().submission, { status: 'unanswered' });
  assert.equal(choiceIn('gala-karaoke'), 'gala-karaoke-gabi');
  assert.equal(voteIn('gala-karaoke'), undefined);

  mock.control({ fail: false });
  await session.send();
  assert.deepEqual(now(), SEALED);
  assert.equal((await storedVotes()).length, 4);
});

test('Votes that were stored without the answer arriving succeed when sent again', async () => {
  const { session, contests, now, send } = await visitContests({ voteOptions: { timeoutMs: 100 } });
  mock.control({ delayMs: 300 });
  await send('gala-karaoke-gabi');
  assert.equal(contests().submission?.status, 'unanswered');

  mock.control({ delayMs: 0 });
  await session.send();
  assert.deepEqual(now(), SEALED, 'it is this same Vote, not an earlier one');
});

test('an earlier Vote from another device counts instead of the new one, and the Guest is told', async () => {
  const { now, send } = await visitContests();
  const other = await visitContests();
  await other.send('gala-karaoke-paulo');

  await send('gala-karaoke-gabi', 'gala-risada-hugo');
  assert.deepEqual(now(), { ...SEALED, earlier: 1 });
  assert.deepEqual(await storedVotes(), ['gala-karaoke-paulo', 'gala-risada-hugo']);
});

test('an answer that arrives after the number changed is not shown to the next Guest', async () => {
  const { session, now } = await visitContests();
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  session.review();
  const sending = session.send();
  session.changeNumber();
  await sending;
  assert.equal(now().name, 'phone');
  await session.submitPhone('11900000002');
  session.confirm();
  assert.deepEqual(now(), { ...SEALED, firstName: 'Bruno' });
});

test('a Vote N8N cannot accept is reported, does not stop the others, and is gone after a reload', async () => {
  const { session, contests, choiceIn, voteIn, send } = await visitContests();
  contests().data.contests.find(({ id }) => id === 'gala-karaoke')!.nominees[0].id = 'gala-karaoke-removido';
  await send('gala-karaoke-removido', 'gala-risada-hugo');
  assert.equal(contests().submission?.status, 'refused');
  assert.equal(voteIn('gala-karaoke'), undefined);
  assert.equal(voteIn('gala-risada'), 'gala-risada-hugo');
  await session.retry();
  assert.equal(choiceIn('gala-karaoke'), undefined);
  await send('gala-karaoke-gabi');
  assert.deepEqual(await storedVotes(), ['gala-karaoke-gabi', 'gala-risada-hugo'], 'the Guest could choose again');
});

const BEFORE = '2036-12-31T23:29:59-03:00';
const CLOSES_AT = '2036-12-31T23:30:00-03:00';
const HOUR = 3_600_000;

/** N8N's time, and a phone whose clock is `fastBy` milliseconds ahead of it. */
function time(start: string, fastBy = 0) {
  let now = Date.parse(start);
  const set = (moment: string | number) => {
    now = new Date(moment).getTime();
    mock.control({ now: new Date(now).toISOString() });
  };
  set(start);
  return { set, clock: () => now + fastBy };
}

for (const [phone, fastBy] of [['right', 0], ['a day fast', 24 * HOUR], ['a day slow', -24 * HOUR]] as const) {
  test(`with a clock that is ${phone}, voting is open until the closing time in N8N and closed from then on`, async () => {
    const { set, clock } = time(BEFORE, fastBy);
    const { session, contests, views, choiceIn, sent } = await visitContests({ clock });
    assert.equal(contests().closed, false);
    const shown = views.length;
    await session.checkClosing();
    assert.equal(views.length, shown, 'nothing changed');

    session.choose('gala-risada', 'gala-risada-hugo');
    set(CLOSES_AT);
    await session.checkClosing();
    assert.equal(contests().closed, true);
    assert.equal(contests().submission?.status, 'late', 'the Guest learns that choosing was not enough');
    await session.send();
    assert.deepEqual(sent, []);
    session.cancel();
    session.choose('gala-risada', 'gala-risada-zeca');
    assert.equal(choiceIn('gala-risada'), 'gala-risada-hugo');
    session.review();
    assert.equal(contests().submission, null);

    assert.equal((await visitContests({ clock })).contests().closed, true);
  });
}

test('when voting ends with only part of the envelope stored, the Guest is told and then sees it sealed', async () => {
  const { set, clock } = time(BEFORE);
  const drafts = draftMemory();
  const first = await visitContests({ drafts, clock });
  first.session.choose('gala-karaoke', 'gala-karaoke-gabi');
  await (await visitContests({ clock })).send('gala-risada-hugo');

  const { session, contests, now } = await visitContests({ drafts, clock });
  set(CLOSES_AT);
  await session.checkClosing();
  assert.equal(contests().submission?.status, 'late');
  session.cancel();
  assert.deepEqual(now(), SEALED);
});

test('an Event that closed long ago opens closed', async () => {
  assert.equal((await visitContests({ eventId: 'exemplo-fechado' })).contests().closed, true);
});

test('when N8N does not say whether voting has ended, it stays open and no Vote is shown as cast', async () => {
  const { set, clock } = time(BEFORE);
  const { session, contests, voteIn } = await visitContests({ clock });
  session.choose('gala-karaoke', 'gala-karaoke-gabi');
  session.review();
  set(CLOSES_AT);
  mock.control({ fail: true });
  await session.checkClosing();
  assert.equal(contests().closed, false);
  assert.equal(contests().submission?.status, 'confirm');
  await session.send();
  assert.equal(contests().submission?.status, 'unanswered');
  assert.equal(voteIn('gala-karaoke'), undefined);

  mock.control({ fail: false });
  await session.send();
  assert.equal(contests().closed, true, 'N8N refused it as late');
  assert.equal(contests().submission?.status, 'late');
  assert.equal(voteIn('gala-karaoke'), undefined);
});

test('a page where voting is closed opens it again when N8N says so', async () => {
  const { set, clock } = time(CLOSES_AT);
  const { session, contests } = await visitContests({ clock });
  assert.equal(contests().closed, true);
  await session.checkClosing();
  assert.equal(contests().closed, true);
  set(BEFORE);
  await session.checkClosing({ again: true });
  assert.equal(contests().closed, false);
});

test('an answer about the closing time that arrives after the number changed is ignored', async () => {
  const { set, clock } = time(BEFORE);
  const { session, now } = await visitContests({ clock });
  set(CLOSES_AT);
  const checking = session.checkClosing();
  session.changeNumber();
  await checking;
  assert.equal(now().name, 'phone');
});

test('a Vote that N8N refuses as late closes voting', async () => {
  const { contests, voteIn, send } = await visitContests();
  mock.control({ now: CLOSES_AT });
  await send('gala-karaoke-gabi');
  assert.equal(contests().closed, true);
  assert.equal(contests().submission?.status, 'late');
  assert.equal(voteIn('gala-karaoke'), undefined);
});

test('a Vote whose answer was lost before the closing time can still be checked after it', async () => {
  const { set, clock } = time(BEFORE);
  const { session, contests, now, send } = await visitContests({ clock, voteOptions: { timeoutMs: 100 } });
  mock.control({ delayMs: 300 });
  await send('gala-karaoke-gabi');

  mock.control({ delayMs: 0 });
  set(CLOSES_AT);
  await session.checkClosing();
  assert.equal(contests().closed, true);
  assert.equal(contests().submission?.status, 'unanswered');
  await session.send();
  assert.deepEqual(now(), SEALED);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, resumeAt, stepFrom, type Step } from './steps.ts';

const contest = (id: string) => ({ id, title: `Título ${id}`, subtitle: null, description: null, nominees: [] });
const result = { finalistIds: ['ana', 'bia'], winnerIds: ['ana'], tally: [{ nomineeId: 'ana', votes: 3 }] };
const counted = { risada: result, atraso: result };
const steps = buildSteps({ contests: [contest('risada'), contest('atraso')] }, counted);
const ids = steps.map((step) => step.id);

test('the Show goes from the opening, through each Contest, to the closing screen', () => {
  assert.deepEqual(steps.map((step) => ('contest' in step ? `${step.kind} ${step.contest.id}` : step.kind)), [
    'opening', 'title risada', 'nominees risada', 'envelope risada', 'winner risada',
    'title atraso', 'nominees atraso', 'envelope atraso', 'winner atraso', 'gallery', 'closing',
  ]);
});

test('every step has its own ID, also when a Contest is called like a screen', () => {
  const all = buildSteps({ contests: [contest('opening'), contest('gallery'), contest('closing')] }, { opening: result, gallery: result, closing: result }).map((step) => step.id);
  assert.equal(new Set(all).size, all.length);
});

test('moving goes one step at a time and stops at both ends', () => {
  assert.equal(stepFrom(steps, ids[0], 1), steps[1]);
  assert.equal(stepFrom(steps, ids[3], -1), steps[2]);
  assert.equal(stepFrom(steps, ids[0], -1), steps[0]);
  assert.equal(stepFrom(steps, ids.at(-1)!, 1), steps.at(-1));
});

test('a stored step is found again when Contests were added before it', () => {
  const later = buildSteps({ contests: [contest('nova'), contest('risada'), contest('atraso')] }, counted);
  assert.equal(resumeAt(later, ids[4]).id, ids[4]);
});

test('without a stored step, or when it no longer exists, the Show starts at the opening', () => {
  assert.equal(resumeAt(steps, undefined).kind, 'opening');
  assert.equal(resumeAt(buildSteps({ contests: [contest('risada')] }, {}), ids[4]).kind, 'opening');
});

const kinds = (all: Step[]) => all.map((step) => step.kind);

test('a Contest that is not counted yet has only its title', () => {
  assert.deepEqual(kinds(buildSteps({ contests: [contest('risada'), contest('atraso')] }, { risada: result })),
    ['opening', 'title', 'nominees', 'envelope', 'winner', 'title', 'gallery', 'closing']);
});

test('a counted Contest without Votes ends with a step that says so', () => {
  assert.deepEqual(kinds(buildSteps({ contests: [contest('karaoke')] }, { karaoke: { ...result, winnerIds: [], tally: [] } })),
    ['opening', 'title', 'nominees', 'envelope', 'no-votes', 'closing']);
});

test('the gallery has the Winners of every Contest that has them, in order', () => {
  const tie = { ...result, winnerIds: ['ana', 'bia'] };
  const none = { ...result, winnerIds: [], tally: [] };
  const gallery = buildSteps({ contests: [contest('risada'), contest('karaoke'), contest('atraso')] }, { atraso: tie, karaoke: none, risada: result })
    .find((step) => step.kind === 'gallery');
  assert.deepEqual(gallery?.winners.map(({ contest: { id }, winnerIds }) => [id, winnerIds]), [['risada', ['ana']], ['atraso', ['ana', 'bia']]]);
});

test('after the opening come all Guests by name, each with the Nominee of the same name', () => {
  const nominee = (id: string, name: string) => ({ id, name, photoUrl: '', text: null });
  const contests = [
    { ...contest('casal'), nominees: [nominee('casal-ana-bia', 'Ana e Bia')] },
    { ...contest('risada'), nominees: [nominee('risada-ana', 'Ana'), nominee('risada-caio', 'Caio')] },
  ];
  const [, step, next] = buildSteps({ contests, guestNames: ['Bia', 'Ana', 'Átila'] }, {});
  assert.ok(step.kind === 'guests');
  assert.deepEqual(step.guests.map(({ name, nominee: same }) => [name, same?.id]), [['Ana', 'risada-ana'], ['Átila', undefined], ['Bia', undefined]]);
  assert.equal(next.id, 'title:casal');
});

test('after the closing screen every Winner and every other Guest has one banner, by name', () => {
  const nominee = (id: string, name: string) => ({ id, name, photoUrl: '', text: null });
  const both = (id: string) => ({ ...contest(id), nominees: [nominee(`${id}-ana`, 'Ana'), nominee(`${id}-bia`, 'Bia')] });
  const won = (...winnerIds: string[]) => ({ ...result, winnerIds });
  const all = buildSteps({ contests: [both('risada'), both('atraso'), both('karaoke')], guestNames: ['Caio', 'Átila', 'Bia'] },
    { risada: won('risada-bia'), atraso: won('atraso-bia'), karaoke: won('karaoke-ana') });
  const step = all.at(-1)!;
  assert.ok(step.kind === 'banners');
  assert.deepEqual(step.banners.map(({ name, contests, nominees }) => [name, contests.map(({ id }) => id), nominees.map(({ id }) => id)]), [
    ['Ana', ['karaoke'], ['karaoke-ana']],
    ['Átila', [], []],
    ['Bia', ['risada', 'atraso'], ['risada-bia', 'atraso-bia']],
    ['Caio', [], []],
  ]);
});

test('the Grand Prize comes after the last Contest, once all are counted, and is on the banner of who won it', () => {
  const both = (id: string) => ({ ...contest(id), nominees: ['Ana', 'Bia'].map((name) => ({ id: `${id}-${name}`, name, photoUrl: '', text: null })) });
  const contests = [both('risada'), both('atraso')];
  const won = (id: string) => ({ finalistIds: [], winnerIds: [`${id}-Ana`], tally: [{ nomineeId: `${id}-Ana`, votes: 2 }] });
  assert.ok(!buildSteps({ contests }, { risada: won('risada') }).some(({ kind }) => kind.startsWith('grand')));

  const all = buildSteps({ contests }, { risada: won('risada'), atraso: won('atraso') });
  assert.deepEqual(kinds(all).slice(8), [
    'winner', 'grand-title', 'grand-count', 'grand-finalists', 'grand-envelope', 'grand-winner', 'gallery', 'closing', 'banners',
  ]);
  assert.deepEqual(all.flatMap((step) => (step.kind === 'winner' ? [step.grandNext] : [])), [false, true]);
  const last = all.at(-1)!;
  assert.ok(last.kind === 'banners');
  assert.deepEqual(last.banners.map(({ name, grand, contests }) => [name, grand, contests.length]), [['Ana', true, 2]]);
});

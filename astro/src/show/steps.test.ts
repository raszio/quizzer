import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, resumeAt, stepFrom, type Step } from './steps.ts';

const contest = (id: string) => ({ id, title: `Título ${id}`, description: null, nominees: [] });
const steps = buildSteps([contest('risada'), contest('atraso')], {});
const ids = steps.map((step) => step.id);

test('the Show goes from the opening, through each Contest, to the closing screen', () => {
  assert.deepEqual(steps.map((step) => ('contest' in step ? `${step.kind} ${step.contest.id}` : step.kind)), [
    'opening', 'title risada', 'nominees risada', 'title atraso', 'nominees atraso', 'closing',
  ]);
});

test('every step has its own ID, also when a Contest is called like a screen', () => {
  const all = buildSteps([contest('opening'), contest('closing')], {}).map((step) => step.id);
  assert.equal(new Set(all).size, all.length);
});

test('moving goes one step at a time and stops at both ends', () => {
  assert.equal(stepFrom(steps, ids[0], 1), steps[1]);
  assert.equal(stepFrom(steps, ids[3], -1), steps[2]);
  assert.equal(stepFrom(steps, ids[0], -1), steps[0]);
  assert.equal(stepFrom(steps, ids[5], 1), steps[5]);
});

test('a stored step is found again when Contests were added before it', () => {
  const later = buildSteps([contest('nova'), contest('risada'), contest('atraso')], {});
  assert.equal(resumeAt(later, ids[4]).id, ids[4]);
});

test('without a stored step, or when it no longer exists, the Show starts at the opening', () => {
  assert.equal(resumeAt(steps, undefined).kind, 'opening');
  assert.equal(resumeAt(buildSteps([contest('risada')], {}), ids[4]).kind, 'opening');
});

const place = (place: 1 | 2 | 3) => ({ place, votes: 10 - place, nomineeIds: [`n${place}`] });
const describe = (step: Step) => (step.kind === 'place' ? `place ${step.result.place}` : step.kind);

test('a counted Contest reveals its Places after its Nominees, one step each', () => {
  const counted = buildSteps([contest('risada'), contest('atraso')], { risada: { places: [place(3), place(2), place(1)] } });
  assert.deepEqual(counted.map(describe), [
    'opening', 'title', 'nominees', 'place 3', 'place 2', 'place 1', 'title', 'nominees', 'closing',
  ]);
  assert.equal(new Set(counted.map((step) => step.id)).size, counted.length);
});

test('empty Places have no step', () => {
  assert.deepEqual(buildSteps([contest('atraso')], { atraso: { places: [place(1)] } }).map(describe),
    ['opening', 'title', 'nominees', 'place 1', 'closing']);
});

test('a counted Contest without Votes has one step that says so', () => {
  assert.deepEqual(buildSteps([contest('karaoke')], { karaoke: { places: [] } }).map(describe),
    ['opening', 'title', 'nominees', 'no-votes', 'closing']);
});

test('the step after the Nominees is found once the Contest is counted', () => {
  const counted = buildSteps([contest('risada'), contest('atraso')], { risada: { places: [place(2), place(1)] } });
  assert.equal(describe(stepFrom(counted, ids[2], 1)), 'place 2');
});

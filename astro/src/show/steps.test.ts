import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, resumeAt, stepFrom, type Step } from './steps.ts';

const contest = (id: string) => ({ id, title: `Título ${id}`, subtitle: null, description: null, nominees: [] });
const result = { finalistIds: ['ana', 'bia'], winnerIds: ['ana'], votes: 3 };
const counted = { risada: result, atraso: result };
const steps = buildSteps([contest('risada'), contest('atraso')], counted);
const ids = steps.map((step) => step.id);

test('the Show goes from the opening, through each Contest, to the closing screen', () => {
  assert.deepEqual(steps.map((step) => ('contest' in step ? `${step.kind} ${step.contest.id}` : step.kind)), [
    'opening', 'title risada', 'nominees risada', 'winner risada', 'title atraso', 'nominees atraso', 'winner atraso', 'closing',
  ]);
});

test('every step has its own ID, also when a Contest is called like a screen', () => {
  const all = buildSteps([contest('opening'), contest('closing')], { opening: result, closing: result }).map((step) => step.id);
  assert.equal(new Set(all).size, all.length);
});

test('moving goes one step at a time and stops at both ends', () => {
  assert.equal(stepFrom(steps, ids[0], 1), steps[1]);
  assert.equal(stepFrom(steps, ids[3], -1), steps[2]);
  assert.equal(stepFrom(steps, ids[0], -1), steps[0]);
  assert.equal(stepFrom(steps, ids[7], 1), steps[7]);
});

test('a stored step is found again when Contests were added before it', () => {
  const later = buildSteps([contest('nova'), contest('risada'), contest('atraso')], counted);
  assert.equal(resumeAt(later, ids[4]).id, ids[4]);
});

test('without a stored step, or when it no longer exists, the Show starts at the opening', () => {
  assert.equal(resumeAt(steps, undefined).kind, 'opening');
  assert.equal(resumeAt(buildSteps([contest('risada')], {}), ids[4]).kind, 'opening');
});

const kinds = (all: Step[]) => all.map((step) => step.kind);

test('a Contest that is not counted yet has only its title', () => {
  assert.deepEqual(kinds(buildSteps([contest('risada'), contest('atraso')], { risada: result })),
    ['opening', 'title', 'nominees', 'winner', 'title', 'closing']);
});

test('a counted Contest without Votes ends with a step that says so', () => {
  assert.deepEqual(kinds(buildSteps([contest('karaoke')], { karaoke: { ...result, winnerIds: [], votes: 0 } })),
    ['opening', 'title', 'nominees', 'no-votes', 'closing']);
});

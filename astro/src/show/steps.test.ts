import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, resumeAt, stepFrom } from './steps.ts';

const contest = (id: string) => ({ id, title: `Título ${id}`, nominees: [] });
const steps = buildSteps([contest('risada'), contest('atraso')]);
const ids = steps.map((step) => step.id);

test('the Show goes from the opening, through each Contest, to the closing screen', () => {
  assert.deepEqual(steps.map((step) => ('contest' in step ? `${step.kind} ${step.contest.id}` : step.kind)), [
    'opening', 'title risada', 'nominees risada', 'title atraso', 'nominees atraso', 'closing',
  ]);
});

test('every step has its own ID, also when a Contest is called like a screen', () => {
  const all = buildSteps([contest('opening'), contest('closing')]).map((step) => step.id);
  assert.equal(new Set(all).size, all.length);
});

test('moving goes one step at a time and stops at both ends', () => {
  assert.equal(stepFrom(steps, ids[0], 1), steps[1]);
  assert.equal(stepFrom(steps, ids[3], -1), steps[2]);
  assert.equal(stepFrom(steps, ids[0], -1), steps[0]);
  assert.equal(stepFrom(steps, ids[5], 1), steps[5]);
});

test('a stored step is found again when Contests were added before it', () => {
  const later = buildSteps([contest('nova'), contest('risada'), contest('atraso')]);
  assert.equal(resumeAt(later, ids[4]).id, ids[4]);
});

test('without a stored step, or when it no longer exists, the Show starts at the opening', () => {
  assert.equal(resumeAt(steps, undefined).kind, 'opening');
  assert.equal(resumeAt(buildSteps([contest('risada')]), ids[4]).kind, 'opening');
});

// The order of the Show's screens.
import type { Contest } from '../n8n/client.ts';
import type { Place } from './places.ts';
import type { Results } from './results.ts';

/** `id` stays the same when steps are added elsewhere, so it can be stored. */
export type Step = { id: string } & (
  | { kind: 'opening' }
  | { kind: 'title'; contest: Contest }
  | { kind: 'nominees'; contest: Contest }
  | { kind: 'place'; contest: Contest; result: Place }
  | { kind: 'no-votes'; contest: Contest }
  | { kind: 'closing' }
);

/** 1 goes forward, -1 goes back. */
export type Direction = 1 | -1;

/** Without `places` the Votes are not counted yet, so the steps end at the Nominees. */
function contestSteps(contest: Contest, places: Place[] | undefined): Step[] {
  return [
    { id: `title:${contest.id}`, kind: 'title', contest },
    { id: `nominees:${contest.id}`, kind: 'nominees', contest },
    ...(places ?? []).map((result): Step => ({ id: `place-${result.place}:${contest.id}`, kind: 'place', contest, result })),
    ...(places?.length === 0 ? [{ id: `no-votes:${contest.id}`, kind: 'no-votes', contest } as const] : []),
  ];
}

export function buildSteps(contests: Contest[], results: Results): Step[] {
  return [
    { id: 'opening', kind: 'opening' },
    ...contests.flatMap((contest) => contestSteps(contest, results[contest.id]?.places)),
    { id: 'closing', kind: 'closing' },
  ];
}

/** The stored step, or the opening when there is none or it no longer exists. */
export function resumeAt(steps: Step[], id: string | undefined): Step {
  return steps.find((step) => step.id === id) ?? steps[0];
}

/** One step from `id`, stopping at the first and the last. */
export function stepFrom(steps: Step[], id: string, direction: Direction): Step {
  const index = steps.indexOf(resumeAt(steps, id)) + direction;
  return steps[Math.min(Math.max(index, 0), steps.length - 1)];
}

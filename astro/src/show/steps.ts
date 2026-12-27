// The order of the Show's screens.
import type { Contest } from '../n8n/client.ts';
import type { ContestResult, Results } from './results.ts';

/** A Contest with its Winners, as the gallery shows them. */
export interface ContestWinners {
  contest: Contest;
  winnerIds: string[];
}

/** `id` stays the same when steps are added elsewhere, so it can be stored. */
export type Step = { id: string } & (
  | { kind: 'opening' }
  | { kind: 'title'; contest: Contest }
  | { kind: 'nominees'; contest: Contest; result: ContestResult }
  | { kind: 'envelope'; contest: Contest; result: ContestResult }
  | { kind: 'winner'; contest: Contest; result: ContestResult }
  | { kind: 'no-votes'; contest: Contest }
  | { kind: 'gallery'; winners: ContestWinners[] }
  | { kind: 'closing' }
);

/** 1 goes forward, -1 goes back. */
export type Direction = 1 | -1;

/** Without a `result` the Votes are not counted yet, so there is only the title. */
function contestSteps(contest: Contest, result: ContestResult | undefined): Step[] {
  const title: Step = { id: `title:${contest.id}`, kind: 'title', contest };
  if (!result) return [title];
  return [
    title,
    { id: `nominees:${contest.id}`, kind: 'nominees', contest, result },
    // Also without a Winner, so that the envelope does not give that away.
    { id: `envelope:${contest.id}`, kind: 'envelope', contest, result },
    result.winnerIds.length
      ? { id: `winner:${contest.id}`, kind: 'winner', contest, result }
      : { id: `no-votes:${contest.id}`, kind: 'no-votes', contest },
  ];
}

export function buildSteps(contests: Contest[], results: Results): Step[] {
  const winners = contests
    .map((contest) => ({ contest, winnerIds: results[contest.id]?.winnerIds ?? [] }))
    .filter(({ winnerIds }) => winnerIds.length);
  return [
    { id: 'opening', kind: 'opening' },
    ...contests.flatMap((contest) => contestSteps(contest, results[contest.id])),
    ...(winners.length ? [{ id: 'gallery', kind: 'gallery', winners } as const] : []),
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

// Counts the Votes of a Contest into its Places.
import type { Contest, VoteRow } from '../n8n/client.ts';

export interface Place {
  place: 1 | 2 | 3;
  votes: number;
  /** In the Contest's order. More than one when they share the Place. */
  nomineeIds: string[];
}

/** The Places that have Nominees, in the order to reveal them. `rows` are the Event's Votes, oldest first. */
export function countPlaces(contest: Contest, rows: VoteRow[]): Place[] {
  const counts = new Map(contest.nominees.map(({ id }) => [id, 0]));
  const counted = new Set<string>();
  for (const { contestId, guestId, nomineeId } of rows) {
    const count = counts.get(nomineeId);
    if (contestId !== contest.id || count === undefined || counted.has(guestId)) continue;
    counted.add(guestId);
    counts.set(nomineeId, count + 1);
  }
  const highest = [...new Set(counts.values())].filter((votes) => votes > 0).sort((a, b) => b - a).slice(0, 3);
  return highest.map((votes, i) => ({
    place: (i + 1) as Place['place'],
    votes,
    nomineeIds: contest.nominees.filter(({ id }) => counts.get(id) === votes).map(({ id }) => id),
  })).reverse();
}

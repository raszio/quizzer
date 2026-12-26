// Counts the Votes of a Contest into its Places.
import type { Contest, VoteRow } from '../n8n/client.ts';

export interface Place {
  place: 1 | 2 | 3;
  votes: number;
  /** In the Contest's order. More than one when they share the Place. */
  nomineeIds: string[];
}

/** The Nominee each Guest chose in the Contest. `rows` are the Event's Votes, oldest first. */
function votesByGuest(contest: Contest, rows: VoteRow[]): Map<string, string> {
  const votes = new Map<string, string>();
  for (const { contestId, guestId, nomineeId } of rows) {
    if (contestId !== contest.id || votes.has(guestId) || !contest.nominees.some(({ id }) => id === nomineeId)) continue;
    votes.set(guestId, nomineeId);
  }
  return votes;
}

/** How many Guests have voted in the Contest. */
export function countGuests(contest: Contest, rows: VoteRow[]): number {
  return votesByGuest(contest, rows).size;
}

/** The Places that have Nominees, in the order to reveal them. `rows` are the Event's Votes, oldest first. */
export function countPlaces(contest: Contest, rows: VoteRow[]): Place[] {
  const counts = new Map(contest.nominees.map(({ id }) => [id, 0]));
  for (const nomineeId of votesByGuest(contest, rows).values()) counts.set(nomineeId, counts.get(nomineeId)! + 1);
  const highest = [...new Set(counts.values())].filter((votes) => votes > 0).sort((a, b) => b - a).slice(0, 3);
  return highest.map((votes, i) => ({
    place: (i + 1) as Place['place'],
    votes,
    nomineeIds: contest.nominees.filter(({ id }) => counts.get(id) === votes).map(({ id }) => id),
  })).reverse();
}

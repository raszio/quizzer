// Counts the Votes of a Contest into its Finalists and Winners.
import type { Contest, VoteRow } from '../n8n/client.ts';

const FINALISTS = 4;

export interface Outcome {
  /** In the Contest's order, so that it does not give the Winner away. */
  finalistIds: string[];
  /** In the Contest's order. More than one after a tie, none without Votes. */
  winnerIds: string[];
  /** The Nominees with Votes, highest count first; between equal counts, in the order chance gave. */
  tally: { nomineeId: string; votes: number }[];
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

/**
 * The Finalists are the Nominees with the most Votes. Chance decides between
 * equal counts, and so also who joins when fewer than four have Votes. Every
 * Winner is a Finalist, even when more than four share the highest count.
 * `rows` are the Event's Votes, oldest first.
 */
export function countOutcome(contest: Contest, rows: VoteRow[], random = Math.random): Outcome {
  const ranked = contest.nominees.map(({ id }) => ({ id, votes: 0, lot: random() }));
  for (const nomineeId of votesByGuest(contest, rows).values()) ranked.find(({ id }) => id === nomineeId)!.votes++;
  ranked.sort((a, b) => b.votes - a.votes || a.lot - b.lot);

  const votes = ranked[0]?.votes ?? 0;
  const winners = votes > 0 ? ranked.filter((nominee) => nominee.votes === votes) : [];
  const finalists = ranked.slice(0, Math.max(FINALISTS, winners.length));
  const idsOf = (chosen: typeof ranked) =>
    contest.nominees.map(({ id }) => id).filter((id) => chosen.some((nominee) => nominee.id === id));
  const tally = ranked.filter((nominee) => nominee.votes > 0).map(({ id, votes }) => ({ nomineeId: id, votes }));
  return { finalistIds: idsOf(finalists), winnerIds: idsOf(winners), tally };
}

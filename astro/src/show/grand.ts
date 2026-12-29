// The Grand Prize: the Votes of every Contest together, by person.
import type { Contest, Nominee } from '../n8n/client.ts';
import { sortByName } from '../text.ts';
import type { Results } from './results.ts';

const FINALISTS = 4;

/** A person with Votes in at least one Contest. */
export interface Contender {
  name: string;
  /** The Nominees who are this person, one for each Contest with Votes for them. */
  nominees: Nominee[];
  votes: number;
  /** How many Contests they won. */
  wins: number;
}

export interface GrandPrize {
  /** The Votes of each Contest, in the order of the Show. */
  counts: { contest: Contest; votes: number }[];
  total: number;
  /** Highest count first. */
  contenders: Contender[];
  /** In alphabetical order, so that it does not give the winner away. */
  finalists: Contender[];
  /** More than one after a tie. */
  winners: Contender[];
}

/**
 * Adds up the results that the Reveals have fixed, so the sum always agrees
 * with what the audience saw. The same name is the same person. Undefined until
 * every Contest is counted, and when nobody has voted.
 *
 * Between equal counts, the finalists are those who won more Contests, and then
 * the first by name. Unlike in a Contest, chance has no part: this is worked
 * out again for every screen and must not change.
 */
export function grandPrizeOf(contests: Contest[], results: Results): GrandPrize | undefined {
  if (contests.some(({ id }) => !results[id])) return undefined;
  const people = new Map<string, Contender>();
  const counts = contests.map((contest) => {
    const { tally, winnerIds } = results[contest.id];
    let sum = 0;
    for (const { nomineeId, votes } of tally) {
      const nominee = contest.nominees.find(({ id }) => id === nomineeId);
      if (!nominee) continue;
      const person = people.get(nominee.name) ?? { name: nominee.name, nominees: [], votes: 0, wins: 0 };
      person.nominees.push(nominee);
      person.votes += votes;
      if (winnerIds.includes(nomineeId)) person.wins++;
      people.set(nominee.name, person);
      sum += votes;
    }
    return { contest, votes: sum };
  });
  if (!people.size) return undefined;

  const contenders = sortByName([...people.values()]).sort((a, b) => b.votes - a.votes || b.wins - a.wins);
  const winners = contenders.filter(({ votes }) => votes === contenders[0].votes);
  return {
    counts,
    total: counts.reduce((all, { votes }) => all + votes, 0),
    contenders,
    finalists: sortByName(contenders.slice(0, Math.max(FINALISTS, winners.length))),
    winners: sortByName(winners),
  };
}

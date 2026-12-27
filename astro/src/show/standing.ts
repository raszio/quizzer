// The final standing of a Contest, as the screen of its Winner shows it.
import type { Outcome } from './count.ts';

/** More would not fit next to the Winner. */
const NAMED = 4;

export interface StandingEntry {
  /** One Nominee, or all those the standing does not name. */
  nomineeIds: string[];
  named: boolean;
  wins: boolean;
  votes: number;
  /** Of all the Votes in the Contest, from 0 to 1. */
  share: number;
}

/**
 * Names the four Nominees with the most Votes, or every Winner when more than
 * four share the highest count, and puts the others with Votes in one last entry.
 */
export function standingOf({ tally, winnerIds }: Pick<Outcome, 'tally' | 'winnerIds'>): { total: number; entries: StandingEntry[] } {
  const sum = (counts: Outcome['tally']) => counts.reduce((all, { votes }) => all + votes, 0);
  const total = sum(tally);
  const entry = (counts: Outcome['tally'], named: boolean): StandingEntry => {
    const nomineeIds = counts.map(({ nomineeId }) => nomineeId);
    const votes = sum(counts);
    return { nomineeIds, named, wins: named && winnerIds.includes(nomineeIds[0]), votes, share: votes / total };
  };
  const names = Math.max(NAMED, winnerIds.length);
  const others = tally.slice(names);
  return {
    total,
    entries: [...tally.slice(0, names).map((count) => entry([count], true)), ...(others.length ? [entry(others, false)] : [])],
  };
}

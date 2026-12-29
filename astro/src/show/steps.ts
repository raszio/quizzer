// The order of the Show's screens.
import type { Contest, Nominee, ShowData } from '../n8n/client.ts';
import { grandPrizeOf, type GrandPrize } from './grand.ts';
import type { ContestResult, Results } from './results.ts';

/** A Contest with its Winners, as the gallery shows them. */
export interface ContestWinners {
  contest: Contest;
  winnerIds: string[];
}

/** A Guest, with the Nominee who is the same person, if there is one. */
export interface PresentedGuest {
  name: string;
  nominee: Nominee | undefined;
}

/** A Winner or a Guest, with every Contest they won, which can be none. */
export interface Banner {
  name: string;
  /** The Nominees who are this person. A Guest can be without one. */
  nominees: Nominee[];
  contests: Contest[];
  /** They won the Grand Prize. */
  grand: boolean;
}

/** The screens of the Grand Prize, in order. */
const GRAND_KINDS = ['grand-title', 'grand-count', 'grand-finalists', 'grand-envelope', 'grand-winner'] as const;
export type GrandKind = typeof GRAND_KINDS[number];

/** `id` stays the same when steps are added elsewhere, so it can be stored. */
export type Step = { id: string } & (
  | { kind: 'opening' }
  | { kind: 'guests'; guests: PresentedGuest[] }
  | { kind: 'title'; contest: Contest }
  | { kind: 'nominees'; contest: Contest; result: ContestResult }
  | { kind: 'envelope'; contest: Contest; result: ContestResult }
  /** `grandNext`: the Grand Prize comes next. */
  | { kind: 'winner'; contest: Contest; result: ContestResult; grandNext: boolean }
  | { kind: 'no-votes'; contest: Contest; grandNext: boolean }
  | { kind: GrandKind; grand: GrandPrize }
  | { kind: 'gallery'; winners: ContestWinners[]; grand: GrandPrize | undefined }
  /** `more`: the banners come next. */
  | { kind: 'closing'; more: boolean }
  | { kind: 'banners'; banners: Banner[] }
);

/** 1 goes forward, -1 goes back. */
export type Direction = 1 | -1;

/** Without a `result` the Votes are not counted yet, so there is only the title. */
function contestSteps(contest: Contest, result: ContestResult | undefined, grandNext: boolean): Step[] {
  const title: Step = { id: `title:${contest.id}`, kind: 'title', contest };
  if (!result) return [title];
  return [
    title,
    { id: `nominees:${contest.id}`, kind: 'nominees', contest, result },
    // Also without a Winner, so that the envelope does not give that away.
    { id: `envelope:${contest.id}`, kind: 'envelope', contest, result },
    result.winnerIds.length
      ? { id: `winner:${contest.id}`, kind: 'winner', contest, result, grandNext }
      : { id: `no-votes:${contest.id}`, kind: 'no-votes', contest, grandNext },
  ];
}

/** In alphabetical order. Only the name tells which Nominee a Guest is. */
function presentGuests({ contests, guestNames = [] }: Pick<ShowData, 'contests' | 'guestNames'>): PresentedGuest[] {
  const nominees = contests.flatMap((contest) => contest.nominees);
  return [...guestNames]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    .map((name) => ({ name, nominee: nominees.find((nominee) => nominee.name === name) }));
}

/** One for each Winner and each other Guest, together in alphabetical order. The same name is the same person. */
function bannersOf(winners: ContestWinners[], guests: PresentedGuest[], grand: GrandPrize | undefined): Banner[] {
  const banners = new Map<string, Banner>();
  // Their banner also exists when they won no Contest.
  for (const { name, nominees } of grand?.winners ?? []) banners.set(name, { name, nominees: [...nominees], contests: [], grand: true });
  for (const { contest, winnerIds } of winners) {
    for (const nominee of contest.nominees.filter(({ id }) => winnerIds.includes(id))) {
      const banner = banners.get(nominee.name) ?? { name: nominee.name, nominees: [], contests: [], grand: false };
      banner.nominees.push(nominee);
      banner.contests.push(contest);
      banners.set(nominee.name, banner);
    }
  }
  for (const { name, nominee } of guests) {
    if (!banners.has(name)) banners.set(name, { name, nominees: nominee ? [nominee] : [], contests: [], grand: false });
  }
  return [...banners.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function buildSteps(data: Pick<ShowData, 'contests' | 'guestNames'>, results: Results): Step[] {
  const { contests } = data;
  const guests = presentGuests(data);
  const winners = contests
    .map((contest) => ({ contest, winnerIds: results[contest.id]?.winnerIds ?? [] }))
    .filter(({ winnerIds }) => winnerIds.length);
  const grand = grandPrizeOf(contests, results);
  const banners = bannersOf(winners, guests, grand);
  return [
    { id: 'opening', kind: 'opening' },
    ...(guests.length ? [{ id: 'guests', kind: 'guests', guests } as const] : []),
    ...contests.flatMap((contest) => contestSteps(contest, results[contest.id], grand !== undefined && contest === contests.at(-1))),
    ...(grand ? GRAND_KINDS.map((kind) => ({ id: kind, kind, grand })) : []),
    ...(winners.length ? [{ id: 'gallery', kind: 'gallery', winners, grand } as const] : []),
    { id: 'closing', kind: 'closing', more: banners.length > 0 },
    ...(banners.length ? [{ id: 'banners', kind: 'banners', banners } as const] : []),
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

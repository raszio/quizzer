// Moves the Show through its steps, without the DOM: main.ts draws them and
// reports what the Host does.
import type { Contest, HostError, ShowData } from '../n8n/client.ts';
import { countGuests, countOutcome } from './count.ts';
import type { resultStore } from './results.ts';
import type { SessionStore } from './session.ts';
import { buildSteps, resumeAt, stepFrom, type Direction, type Step } from './steps.ts';
import type { voteCopy } from './vote-copy.ts';

/** What the Host is told about a count: that it has started, or why it failed. */
export type Notice = 'counting' | HostError['code'];

/** What the screen says about the Votes. */
export interface VotesOnScreen {
  /** `count` of the Event's `guests` have voted in the Contest. */
  voted?: { count: number; guests: number };
  /** The Votes in use are not fresh, but from this moment, in milliseconds. */
  staleSince?: number;
}

export interface RunOptions {
  data: ShowData;
  copy: ReturnType<typeof voteCopy>;
  results: ReturnType<typeof resultStore>;
  session: SessionStore;
  /** The Show has moved to this step: draw it, and drop the notice. */
  onStep(step: Step): void;
  onNotice(notice: Notice): void;
}

export function runShow({ data, copy, results, session, onStep, onNotice }: RunOptions) {
  /** A Contest gets its Reveal's steps once its Votes are counted. */
  const steps = () => buildSteps(data.contests, results.load());
  let current = resumeAt(steps(), session.load().stepId);
  let counting = false;

  /** Counts the Votes and fixes the result. False when they could not be read; the Host can try again. */
  async function startReveal(contest: Contest): Promise<boolean> {
    counting = true;
    onNotice('counting');
    const votes = await copy.forReveal();
    counting = false;
    if (!votes.ok) {
      onNotice(votes.error.code);
      return false;
    }
    const { votes: rows, staleSince } = votes.data;
    results.keep(contest.id, { ...countOutcome(contest, rows), staleSince });
    return true;
  }

  return {
    /** Where the Show is now; after a reload, where it was. */
    step: () => current,

    votes(): VotesOnScreen {
      if (current.kind === 'title') {
        const latest = copy.latest();
        if (!latest) return {};
        const count = countGuests(current.contest, latest.votes);
        // Guests can be added after the data was loaded.
        const voted = { count, guests: Math.max(count, data.guestCount) };
        return { voted, staleSince: copy.isFresh() ? undefined : latest.readAt };
      }
      if (current.kind === 'nominees' || current.kind === 'winner' || current.kind === 'no-votes') {
        // A result does not change, so neither does its mark.
        return { staleSince: results.load()[current.contest.id]?.staleSince };
      }
      return {};
    },

    /** Moving on from a Contest's title for the first time starts the Contest's Reveal. Does nothing while the Votes are counted. */
    async move(direction: Direction): Promise<void> {
      if (counting) return;
      if (direction === 1 && current.kind === 'title' && !results.load()[current.contest.id]) {
        if (!await startReveal(current.contest)) return;
      }
      const next = stepFrom(steps(), current.id, direction);
      if (next.id === current.id) return;
      current = next;
      session.save({ stepId: current.id });
      onStep(current);
    },

    /** How many Contests have a result in this browser. */
    storedResults: () => Object.keys(results.load()).length,

    /** Lets the Host rehearse again. */
    clearResults() {
      results.clear();
      // Votes of the rehearsal must not come back in the real Show.
      copy.clear();
      void copy.refresh();
    },
  };
}

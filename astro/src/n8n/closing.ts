// When voting ends. N8N decides, by its own clock: the clock of a phone or of
// the Host's computer can be wrong, and the closing time can be extended.
import type { AwardsEvent } from './client.ts';

/** From the closing time on, voting is closed. A closing time that cannot be read counts as closed. */
export function isVotingOpen(closesAt: string, now: number): boolean {
  return now < Date.parse(closesAt);
}

export interface Closing {
  closesAt: string;
  /** How far N8N's clock is ahead of this device's, in milliseconds. */
  offset: number;
}

/** From an answer of Identify or Show. Call it as soon as the answer arrives. */
export function readClosing({ event, now }: { event: Pick<AwardsEvent, 'closesAt'>; now: string }, clock = Date.now): Closing {
  return { closesAt: event.closesAt, offset: Date.parse(now) - clock() };
}

/** How long to wait before asking again after N8N did not answer. */
const RETRY_MS = 15_000;

export type ClosingWatch = ReturnType<typeof watchClosing>;

/** `ask` asks N8N again, and gives null when it does not answer. */
export function watchClosing(closing: Closing, ask: () => Promise<Closing | null>, clock = Date.now) {
  const isTimeLeft = () => isVotingOpen(closing.closesAt, clock() + closing.offset);
  let open = isTimeLeft();
  let asking = false;
  let retryAt = -Infinity;

  return {
    isOpen: () => open,
    /** N8N refused a Vote as late. */
    close() {
      open = false;
    },
    /**
     * Asks N8N once the closing time has passed, and only closes voting when N8N
     * confirms it. Until then it stays open, which is safe: N8N refuses late
     * Votes. Call it often. With `again`, it also asks when voting is closed
     * already. Returns whether voting has just closed or opened.
     */
    async check({ again = false } = {}): Promise<boolean> {
      if (asking || (open ? isTimeLeft() || clock() < retryAt : !again)) return false;
      asking = true;
      const answer = await ask();
      asking = false;
      if (!answer) {
        retryAt = clock() + RETRY_MS;
        return false;
      }
      const before = open;
      closing = answer;
      open = isTimeLeft();
      return open !== before;
    },
  };
}

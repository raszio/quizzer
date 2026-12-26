// The last good copy of the Event's Votes. It drives the number of Guests who
// have voted, and a Reveal falls back on it when N8N does not answer. It is in
// localStorage, so it survives a reload or a closed tab.
import type { CallOptions, HostError, Result, VoteRow } from '../n8n/client.ts';

/** How often to read the Votes in the background. */
export const REFRESH_MS = 60_000;
/** A background read can take 10 seconds, so a copy older than this has missed one. */
const FRESH_MS = REFRESH_MS + 15_000;
const REVEAL_TIMEOUT_MS = 4_000;

export interface VoteCopy {
  votes: VoteRow[];
  /** When the request started, in milliseconds. */
  readAt: number;
}

/** `staleSince`: N8N did not answer, and these are the Votes of that moment. */
export type RevealVotes = Result<{ votes: VoteRow[]; staleSince?: number }, HostError>;

/** `read` asks N8N for the Votes of this Event. */
export function voteCopy(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, eventId: string,
  read: (options?: CallOptions) => Promise<Result<{ votes: VoteRow[] }, HostError>>, now = Date.now,
) {
  const key = `gg-awards:votes:${eventId}`;
  let latest = load();
  let requests = 0;
  /** Answers to this request and the ones before it come too late to be kept. */
  let settled = 0;

  function load(): VoteCopy | undefined {
    try {
      return JSON.parse(storage.getItem(key) ?? 'null') ?? undefined;
    } catch {
      return undefined;
    }
  }

  async function request(options?: CallOptions) {
    const number = ++requests;
    const readAt = now();
    const result = await read(options);
    if (result.ok && number > settled) {
      settled = number;
      latest = { votes: result.data.votes, readAt };
      storage.setItem(key, JSON.stringify(latest));
    }
    return result;
  }

  return {
    latest: () => latest,
    isFresh: () => latest !== undefined && Math.abs(now() - latest.readAt) <= FRESH_MS,
    /** Reads in the background. When that fails, the copy stays as it was. */
    async refresh(): Promise<void> {
      await request();
    },
    /** Fresh Votes if N8N answers in time, otherwise the copy. Fails only without a copy. */
    async forReveal(): Promise<RevealVotes> {
      const result = await request({ timeoutMs: REVEAL_TIMEOUT_MS });
      if (result.ok || !latest) return result;
      return { ok: true, data: { votes: latest.votes, staleSince: latest.readAt } };
    },
    /** Also drops the answers still on their way. */
    clear() {
      settled = requests;
      latest = undefined;
      storage.removeItem(key);
    },
  };
}

// What a reload of the Show needs, kept until the browser tab is closed.
import type { ShowData } from '../n8n/client.ts';

export interface Stored {
  /** Needed again to load the data and to count the Votes. */
  password?: string;
  /** Used when N8N does not answer after a reload. */
  data?: ShowData;
  stepId?: string;
  /** By Contest ID: when the copy of the Votes was read, for each Reveal that N8N did not answer. */
  staleReveals?: Record<string, number>;
}

/** `eventId` is the one in the address; without it, the active Event. */
export function showSession(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, eventId: string | undefined) {
  const key = `gg-awards:show:${eventId ?? ''}`;

  function load(): Stored {
    try {
      return JSON.parse(storage.getItem(key) ?? '{}');
    } catch {
      return {};
    }
  }

  return {
    load,
    /** Fields left out keep their value. */
    save: (changes: Stored) => storage.setItem(key, JSON.stringify({ ...load(), ...changes })),
    clear: () => storage.removeItem(key),
  };
}

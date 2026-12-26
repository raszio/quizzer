// The results of the Reveals that have started. They must never change, so they
// are kept in localStorage, which also survives a closed tab or browser. Only
// the Host removes them, on purpose, to rehearse again.
import type { Place } from './places.ts';

/** By Contest ID. An empty list is a Contest without Votes; a missing one has not been counted. */
export type Results = Record<string, Place[]>;

export function showResults(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, eventId: string) {
  const key = `gg-awards:results:${eventId}`;

  function load(): Results {
    try {
      return JSON.parse(storage.getItem(key) ?? '{}');
    } catch {
      return {};
    }
  }

  return {
    load,
    /** Does nothing when the Contest already has a result. */
    keep: (contestId: string, places: Place[]) => storage.setItem(key, JSON.stringify({ [contestId]: places, ...load() })),
    clear: () => storage.removeItem(key),
  };
}

// The results of the Reveals that have started. They must never change, so they
// are kept in localStorage, which also survives a closed tab or browser. Only
// the Host removes them, on purpose, to rehearse again.
import { jsonStore, type StorageSource } from '../storage.ts';
import type { Outcome } from './count.ts';

export interface ContestResult extends Outcome {
  /** When the Votes were read, in milliseconds, if N8N did not answer at the Reveal and they came from the copy. */
  staleSince?: number;
}

/** By Contest ID. A Contest that has not been counted is missing. */
export type Results = Record<string, ContestResult>;

export function resultStore(storage: StorageSource, eventId: string) {
  // "tallies", because browsers can still have results in older shapes under "results" and "outcomes".
  const store = jsonStore<Results>(storage, `gg-awards:tallies:${eventId}`, {});
  return {
    load: store.load,
    /** Does nothing when the Contest already has a result. */
    keep: (contestId: string, result: ContestResult) => store.save({ [contestId]: result, ...store.load() }),
    clear: store.clear,
  };
}

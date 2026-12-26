// What a reload of the Show needs, kept until the browser tab is closed.
import type { HostError, N8nClient, Result, ShowData } from '../n8n/client.ts';
import { readClosing } from '../n8n/closing.ts';
import { jsonStore, type StorageSource } from '../storage.ts';

/** After a reload the data is already in the session, so do not keep the audience waiting for N8N. */
const RELOAD_TIMEOUT_MS = 4_000;

export interface Stored {
  /** Needed again to load the data and to count the Votes. */
  password?: string;
  /** Used when N8N does not answer after a reload. */
  data?: ShowData;
  /** How far N8N's clock was ahead of this computer's when it sent the data, in milliseconds. */
  clockOffset?: number;
  stepId?: string;
}

export type SessionStore = ReturnType<typeof sessionStore>;

/** `eventId` is the one in the address; without it, the active Event. */
export function sessionStore(storage: StorageSource, eventId: string | undefined) {
  const store = jsonStore<Stored>(storage, `gg-awards:show:${eventId ?? ''}`, {});
  return {
    load: store.load,
    /** Fields left out keep their value; `undefined` removes one. */
    save: (changes: Stored) => store.save({ ...store.load(), ...changes }),
  };
}

export interface SignInOptions {
  n8n: Pick<N8nClient, 'show'>;
  session: SessionStore;
  eventId: string | undefined;
  /** This computer's clock, in milliseconds. */
  clock?: () => number;
}

/** Loads the Show's data. When N8N does not answer, the data stored under the same password is used. */
export async function signIn(
  { n8n, session, eventId, clock = Date.now }: SignInOptions, password: string,
): Promise<Result<{ data: ShowData; clockOffset: number }, HostError>> {
  const stored = session.load();
  const copy = stored.password === password ? stored.data : undefined;
  const result = await n8n.show({ password, eventId }, copy && { timeoutMs: RELOAD_TIMEOUT_MS });
  if (result.ok) {
    const { data } = result;
    const clockOffset = readClosing(data, clock).offset;
    session.save({ password, data, clockOffset });
    return { ok: true, data: { data, clockOffset } };
  }
  if (result.error.code === 'unavailable') {
    return copy ? { ok: true, data: { data: copy, clockOffset: stored.clockOffset ?? 0 } } : result;
  }
  // Only the password: after signing in again the Host returns to the same step.
  session.save({ password: undefined });
  return result;
}

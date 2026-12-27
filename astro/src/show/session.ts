// What a reload of the Show needs, kept until the browser tab is closed.
import type { HostError, N8nClient, Result, ShowData } from '../n8n/client.ts';
import { jsonStore, type StorageSource } from '../storage.ts';

/** After a reload the data is already in the session, so do not keep the audience waiting for N8N. */
const RELOAD_TIMEOUT_MS = 4_000;

export interface Stored {
  /** Needed again to load the data and to count the Votes. */
  password?: string;
  /** Used when N8N does not answer after a reload. */
  data?: ShowData;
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
}

/** Loads the Show's data. When N8N does not answer, the data stored under the same password is used. */
export async function signIn(
  { n8n, session, eventId }: SignInOptions, password: string,
): Promise<Result<ShowData, HostError>> {
  const stored = session.load();
  const copy = stored.password === password ? stored.data : undefined;
  const result = await n8n.show({ password, eventId }, copy && { timeoutMs: RELOAD_TIMEOUT_MS });
  if (result.ok) {
    session.save({ password, data: result.data });
    return result;
  }
  if (result.error.code === 'unavailable') {
    return copy ? { ok: true, data: copy } : result;
  }
  // Only the password: after signing in again the Host returns to the same step.
  session.save({ password: undefined });
  return result;
}

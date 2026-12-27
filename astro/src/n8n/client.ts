// The four N8N endpoints, as described in docs/n8n-contract.md.

export interface AwardsEvent {
  id: string;
  title: string;
  /** When voting ends: ISO 8601 with an offset. */
  closesAt: string;
}

export interface Nominee {
  id: string;
  name: string;
  photoUrl: string;
  text: string | null;
}

/** Nominees are in the order to show them. */
export interface Contest {
  id: string;
  title: string;
  /** What the award is about in a few words, under a playful title. */
  subtitle: string | null;
  description: string | null;
  nominees: Nominee[];
}

/** A Guest's Vote in one Contest. */
export interface Vote {
  contestId: string;
  nomineeId: string;
}

export interface Identified {
  /** The time in N8N when it answered: ISO 8601. See closing.ts. */
  now: string;
  guest: { id: string; firstName: string };
  event: AwardsEvent;
  /** In the order to show them. */
  contests: Contest[];
  votes: Vote[];
}

export interface ShowData {
  /** The time in N8N when it answered: ISO 8601. See closing.ts. */
  now: string;
  event: AwardsEvent;
  /** In the order to show them. */
  contests: Contest[];
  guestCount: number;
}

export interface VoteRow extends Vote {
  guestId: string;
  votedAt: string;
}

/** `unavailable`: N8N did not give an answer that is in the contract, so trying again may help. */
type Refusal<Code extends string> = { code: Code | 'invalid_request' | 'event_not_found' | 'unavailable' };

export type IdentifyError = Refusal<'guest_not_found'>;
export type VoteError =
  | Refusal<'guest_not_found' | 'contest_not_found' | 'nominee_not_found'>
  | { code: 'already_voted'; vote: Vote }
  | { code: 'voting_closed'; closesAt: string };
export type HostError = Refusal<'wrong_password'>;

export type Result<Data, Failure> = { ok: true; data: Data } | { ok: false; error: Failure };

export interface CallOptions {
  /** Give up after this long and return `unavailable`. */
  timeoutMs?: number;
}

export interface N8nClient {
  /** `phone` as 11 digits, see normalizePhone. Without `eventId`, the active Event. */
  identify(request: { phone: string; eventId?: string }, options?: CallOptions): Promise<Result<Identified, IdentifyError>>;
  /**
   * Safe to call again after `unavailable`: when the same Vote was already
   * stored, it succeeds. `already_voted` means the Guest chose another Nominee.
   */
  vote(request: { phone: string; eventId: string } & Vote, options?: CallOptions): Promise<Result<{ vote: Vote }, VoteError>>;
  /** Without `eventId`, the active Event. */
  show(request: { password: string; eventId?: string }, options?: CallOptions): Promise<Result<ShowData, HostError>>;
  /** Oldest first. A Guest can have more than one row per Contest: only the first counts. */
  votes(request: { password: string; eventId: string }, options?: CallOptions): Promise<Result<{ votes: VoteRow[] }, HostError>>;
}

const DEFAULT_TIMEOUT_MS = 10_000;

const COMMON_ERRORS = ['invalid_request', 'event_not_found'];

type Body = Record<string, unknown>;
const isObject = (value: unknown): value is Body => typeof value === 'object' && value !== null && !Array.isArray(value);
const isVote = (value: unknown) => isObject(value) && typeof value.contestId === 'string' && typeof value.nomineeId === 'string';

/** Calls never throw. `baseUrl` is the setting PUBLIC_N8N_BASE_URL; without it every call is `unavailable`. */
export function createN8nClient(baseUrl: string | undefined): N8nClient {
  /**
   * `isData` and `errors` keep out answers that are not in the contract, such
   * as N8N's own message when a workflow ends without responding.
   */
  async function call<Data, Failure extends { code: string }>(
    path: string, request: object, { timeoutMs = DEFAULT_TIMEOUT_MS }: CallOptions,
    isData: (body: Body) => boolean, errors: Record<string, (body: Body) => boolean>,
  ): Promise<Result<Data, Failure>> {
    const unavailable = { ok: false, error: { code: 'unavailable' } as Failure } as const;
    if (!baseUrl) {
      console.error('PUBLIC_N8N_BASE_URL is not set, so the site cannot reach N8N.');
      return unavailable;
    }
    let ok: boolean;
    let body: unknown;
    // Not AbortSignal.timeout, which Safari only has since version 16.
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: abort.signal,
      });
      ok = response.ok;
      body = await response.json();
    } catch {
      return unavailable;
    } finally {
      clearTimeout(timer);
    }
    if (!isObject(body)) return unavailable;
    if ('error' in body) {
      const { error: code, ...details } = body;
      const known = typeof code === 'string' && (COMMON_ERRORS.includes(code) || (Object.hasOwn(errors, code) && errors[code](body)));
      return known ? { ok: false, error: { code, ...details } as unknown as Failure } : unavailable;
    }
    return ok && isData(body) ? { ok: true, data: body as Data } : unavailable;
  }

  const always = () => true;
  const isTime = (value: unknown) => typeof value === 'string' && !Number.isNaN(Date.parse(value));
  const hasContests = (body: Body) => isTime(body.now) && isObject(body.event) && Array.isArray(body.contests);

  return {
    identify: (request, options = {}) => call('awards-identify', request, options,
      (body) => hasContests(body) && isObject(body.guest) && Array.isArray(body.votes),
      { guest_not_found: always }),

    async vote(request, options = {}) {
      const result = await call<{ vote: Vote }, VoteError>('awards-vote', request, options,
        (body) => isVote(body.vote),
        {
          guest_not_found: always, contest_not_found: always, nominee_not_found: always,
          already_voted: (body) => isVote(body.vote),
          voting_closed: (body) => typeof body.closesAt === 'string',
        });
      if (!result.ok && result.error.code === 'already_voted' && result.error.vote.nomineeId === request.nomineeId) {
        return { ok: true, data: { vote: result.error.vote } };
      }
      return result;
    },

    show: (request, options = {}) => call('awards-show', request, options,
      (body) => hasContests(body) && typeof body.guestCount === 'number',
      { wrong_password: always }),

    votes: (request, options = {}) => call('awards-votes', request, options,
      (body) => Array.isArray(body.votes),
      { wrong_password: always }),
  };
}

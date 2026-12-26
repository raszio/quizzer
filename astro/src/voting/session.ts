// What a Guest goes through on the voting page, without the DOM: page.ts draws
// the views and reports what the Guest does.
import type { Contest, Identified, N8nClient, Nominee } from '../n8n/client.ts';
import { normalizePhone } from '../n8n/phone.ts';

export type View =
  /** `typed` is what to put in the field. */
  | { name: 'phone'; typed: string; problem?: 'incomplete' | 'not_found' }
  | { name: 'loading' }
  /** N8N did not answer: the Guest can retry. */
  | { name: 'unavailable' }
  | { name: 'event_not_found' }
  | { name: 'confirm'; firstName: string }
  | {
    name: 'contests';
    phone: string;
    data: Identified;
    /** How many Contests the Guest has not voted in. */
    remaining: number;
    /** Voting has ended. */
    closed: boolean;
    /** IDs of the Contests where N8N kept an earlier Vote instead of the one just sent. */
    earlier: string[];
    ballot: Ballot | null;
  };

/** The Vote the Guest is casting. */
export interface Ballot {
  contest: Contest;
  nominee: Nominee;
  /**
   * - `unanswered`: N8N did not answer, so the Vote may or may not be stored; sending it again is safe.
   * - `late`: voting ended first. - `refused`: N8N no longer knows what the Guest chose. Neither is stored.
   */
  status: 'confirm' | 'sending' | 'unanswered' | 'late' | 'refused';
}

/** Where the Guest's phone keeps their number between visits. */
export interface PhoneMemory {
  load(): string | null;
  save(phone: string): void;
  clear(): void;
}

export interface SessionOptions {
  n8n: Pick<N8nClient, 'identify' | 'vote'>;
  memory: PhoneMemory;
  /** Without it, the active Event. */
  eventId?: string;
  /** The phone's clock, in milliseconds. */
  now?: () => number;
  show(view: View): void;
}

export type Session = ReturnType<typeof createSession>;

export function createSession({ n8n, memory, eventId, now = Date.now, show }: SessionOptions) {
  let typed = '';
  /** The number to look up, and whether its owner already said the name is theirs. */
  let request = { phone: '', confirmed: false };
  let found: Identified | null = null;
  let busy = false;
  let ballot: Ballot | null = null;
  let closed = false;
  let earlier: string[] = [];

  const isPastClosing = ({ event }: Identified) => now() >= Date.parse(event.closesAt);

  function forget() {
    found = null;
    ballot = null;
    closed = false;
    earlier = [];
  }

  async function identify() {
    if (busy) return;
    busy = true;
    forget();
    show({ name: 'loading' });
    const result = await n8n.identify({ phone: request.phone, eventId });
    busy = false;
    if (result.ok) {
      found = result.data;
      closed = isPastClosing(found);
      if (request.confirmed) showContests();
      else show({ name: 'confirm', firstName: found.guest.firstName });
      return;
    }
    switch (result.error.code) {
      case 'guest_not_found': return show({ name: 'phone', typed, problem: 'not_found' });
      case 'invalid_request': return show({ name: 'phone', typed, problem: 'incomplete' });
      case 'event_not_found': return show({ name: 'event_not_found' });
      case 'unavailable': return show({ name: 'unavailable' });
    }
  }

  const hasVoted = (contestId: string) => !!found?.votes.some((vote) => vote.contestId === contestId);

  /** N8N holds this Vote, so the ballot is done. */
  function store(contestId: string, nomineeId: string) {
    if (found) found = { ...found, votes: [...found.votes, { contestId, nomineeId }] };
    ballot = null;
  }

  function showContests() {
    if (!found) return;
    const remaining = found.contests.filter(({ id }) => !hasVoted(id)).length;
    show({ name: 'contests', phone: request.phone, data: found, remaining, closed, earlier, ballot });
  }

  return {
    /** Opens the page: a remembered Guest goes straight to the Contests. */
    async start() {
      const phone = memory.load();
      if (!phone) return show({ name: 'phone', typed });
      typed = phone;
      request = { phone, confirmed: true };
      await identify();
    },
    async submitPhone(input: string) {
      if (busy) return;
      typed = input;
      const phone = normalizePhone(input);
      if (!phone) return show({ name: 'phone', typed, problem: 'incomplete' });
      request = { phone, confirmed: false };
      await identify();
    },
    /** The Guest says the first name is theirs. */
    confirm() {
      if (!found) return;
      request.confirmed = true;
      memory.save(request.phone);
      showContests();
    },
    /** Back to the number as it was typed, to correct it. */
    goBack() {
      forget();
      show({ name: 'phone', typed });
    },
    /** Asks the Guest to confirm a Vote for this Nominee. */
    choose(contestId: string, nomineeId: string) {
      const contest = found?.contests.find(({ id }) => id === contestId);
      const nominee = contest?.nominees.find(({ id }) => id === nomineeId);
      if (!contest || !nominee || closed || hasVoted(contestId) || ballot?.status === 'sending') return;
      ballot = { contest, nominee, status: 'confirm' };
      showContests();
    },
    /** Leaves the ballot. While its Vote is on the way it stays, and is shown again. */
    cancelVote() {
      if (!ballot) return;
      if (ballot.status !== 'sending') ballot = null;
      showContests();
    },
    /** Sends the Vote the Guest confirmed, also again after `unanswered`. */
    async sendVote() {
      if (!found || (ballot?.status !== 'confirm' && ballot?.status !== 'unanswered')) return;
      const { contest, nominee } = ballot;
      const sending: Ballot = { contest, nominee, status: 'sending' };
      ballot = sending;
      showContests();
      const result = await n8n.vote({ phone: request.phone, eventId: found.event.id, contestId: contest.id, nomineeId: nominee.id });
      // The Guest changed the number meanwhile.
      if (ballot !== sending) return;

      if (result.ok) {
        store(contest.id, result.data.vote.nomineeId);
      } else if (result.error.code === 'already_voted') {
        store(contest.id, result.error.vote.nomineeId);
        earlier = [...earlier, contest.id];
      } else if (result.error.code === 'voting_closed') {
        closed = true;
        ballot = { contest, nominee, status: 'late' };
      } else {
        ballot = { contest, nominee, status: result.error.code === 'unavailable' ? 'unanswered' : 'refused' };
      }
      showContests();
    },
    /**
     * Ends voting on the page when the closing time has passed. Call it often.
     * A Vote already sent is left to N8N, which may have stored it in time.
     */
    checkClosing() {
      if (!found || !request.confirmed || closed || !isPastClosing(found)) return;
      closed = true;
      if (ballot?.status === 'confirm') ballot = { ...ballot, status: 'late' };
      showContests();
    },
    /** Loads everything again, after `unavailable` or a `refused` Vote. */
    retry: identify,
    /** Another Guest will use this phone. */
    changeNumber() {
      memory.clear();
      typed = '';
      forget();
      show({ name: 'phone', typed });
    },
  };
}

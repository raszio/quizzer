// What a Guest goes through on the voting page, without the DOM: page.ts draws
// the views and reports what the Guest does.
import { readClosing, watchClosing, type ClosingWatch } from '../n8n/closing.ts';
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
    pending: PendingVote | null;
  };

/** The Vote the Guest is casting. N8N does not have it, as far as the page knows. */
export interface PendingVote {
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
  /** The phone's clock, in milliseconds. It can be wrong. */
  now?: () => number;
  show(view: View): void;
}

export function createSession({ n8n, memory, eventId, now, show }: SessionOptions) {
  let typed = '';
  /** The number to look up, and whether its owner already said the name is theirs. */
  let request = { phone: '', confirmed: false };
  let found: Identified | null = null;
  let busy = false;
  let pending: PendingVote | null = null;
  let closing: ClosingWatch | null = null;
  let earlier: string[] = [];

  function forget() {
    found = null;
    pending = null;
    closing = null;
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
      closing = watchClosing(readClosing(found, now), askClosing(request.phone, found.event.id), now);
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

  const askClosing = (phone: string, id: string) => async () => {
    const result = await n8n.identify({ phone, eventId: id });
    return result.ok ? readClosing(result.data, now) : null;
  };

  const isClosed = () => !!closing && !closing.isOpen();

  const hasVoted = (contestId: string) => !!found?.votes.some((vote) => vote.contestId === contestId);

  /** N8N holds this Vote, so it is no longer pending. */
  function store(contestId: string, nomineeId: string) {
    if (found) found = { ...found, votes: [...found.votes, { contestId, nomineeId }] };
    pending = null;
  }

  function showContests() {
    if (!found) return;
    const remaining = found.contests.filter(({ id }) => !hasVoted(id)).length;
    show({ name: 'contests', phone: request.phone, data: found, remaining, closed: isClosed(), earlier, pending });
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
      if (!contest || !nominee || isClosed() || hasVoted(contestId) || pending?.status === 'sending') return;
      pending = { contest, nominee, status: 'confirm' };
      showContests();
    },
    /** Drops the pending Vote. One that is on its way stays, and is shown again. */
    cancelVote() {
      if (!pending) return;
      if (pending.status !== 'sending') pending = null;
      showContests();
    },
    /** Sends the Vote the Guest confirmed, also again after `unanswered`. */
    async sendVote() {
      if (!found || (pending?.status !== 'confirm' && pending?.status !== 'unanswered')) return;
      const { contest, nominee } = pending;
      const sending: PendingVote = { contest, nominee, status: 'sending' };
      pending = sending;
      showContests();
      const result = await n8n.vote({ phone: request.phone, eventId: found.event.id, contestId: contest.id, nomineeId: nominee.id });
      // The Guest changed the number meanwhile.
      if (pending !== sending) return;

      if (result.ok) {
        store(contest.id, result.data.vote.nomineeId);
      } else if (result.error.code === 'already_voted') {
        store(contest.id, result.error.vote.nomineeId);
        earlier = [...earlier, contest.id];
      } else if (result.error.code === 'voting_closed') {
        closing?.close();
        pending = { contest, nominee, status: 'late' };
      } else {
        pending = { contest, nominee, status: result.error.code === 'unavailable' ? 'unanswered' : 'refused' };
      }
      showContests();
    },
    /**
     * Ends voting on the page when N8N says that the closing time has passed.
     * Call it often. With `again`, closed voting can also open, after the
     * closing time was extended. A Vote already sent is left to N8N, which may
     * have stored it in time.
     */
    async checkClosing(options?: { again: boolean }) {
      const watch = closing;
      if (!watch || !request.confirmed) return;
      // The Guest can change the number meanwhile.
      if (!await watch.check(options) || watch !== closing) return;
      if (isClosed() && pending?.status === 'confirm') pending = { ...pending, status: 'late' };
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

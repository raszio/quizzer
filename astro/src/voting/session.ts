// What a Guest goes through on the voting page, without the DOM: page.ts draws
// the views and reports what the Guest does.
import { readClosing, watchClosing, type ClosingWatch } from '../n8n/closing.ts';
import type { Identified, N8nClient, Vote } from '../n8n/client.ts';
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
    /** What the Guest chose and has not sent, one per Contest. N8N does not have these, as far as the page knows. */
    choices: Vote[];
    /** How many Contests have neither a Vote nor a Choice. */
    remaining: number;
    /** Voting has ended. */
    closed: boolean;
    /** IDs of the Contests where N8N kept an earlier Vote instead of the one just sent. */
    earlier: string[];
    submission: Submission | null;
  }
  /**
   * The Guest has sent their envelope, and it is final: this view has neither the Contests nor the Votes.
   * `earlier` is how many of the Votes just sent lost to one that N8N already had.
   */
  | { name: 'sealed'; firstName: string; earlier: number };

/** Sending all Choices, in one request. Those that N8N stored are Votes, also when others failed. */
export type Submission =
  | { status: 'confirm' }
  | { status: 'sending' }
  /**
   * About the Choices that are left.
   * - `unanswered`: N8N did not answer, so they may be stored; sending them again is safe.
   * - `late`: voting ended first. - `refused`: N8N no longer knows what the Guest chose. Neither is stored.
   */
  | { status: 'unanswered' | 'late' | 'refused' };

/** Where the Guest's phone keeps their number between visits. */
export interface PhoneMemory {
  load(): string | null;
  save(phone: string): void;
  clear(): void;
}

/** The Choices of one Guest in one Event. */
export interface Draft {
  eventId: string;
  guestId: string;
  choices: Vote[];
}

/** Where the Guest's phone keeps their Choices until they are sent. */
export interface DraftMemory {
  load(): Draft | null;
  save(draft: Draft): void;
  clear(): void;
}

export interface SessionOptions {
  n8n: Pick<N8nClient, 'identify' | 'vote'>;
  memory: PhoneMemory;
  drafts: DraftMemory;
  /** Without it, the active Event. */
  eventId?: string;
  /** The phone's clock, in milliseconds. It can be wrong. */
  now?: () => number;
  show(view: View): void;
}

export function createSession({ n8n, memory, drafts, eventId, now, show }: SessionOptions) {
  let typed = '';
  /** The number to look up, and whether its owner already said the name is theirs. */
  let request = { phone: '', confirmed: false };
  let found: Identified | null = null;
  let busy = false;
  let choices: Vote[] = [];
  let submission: Submission | null = null;
  let closing: ClosingWatch | null = null;
  let earlier: string[] = [];
  /** Everything the Guest confirmed is stored. */
  let sent = false;

  function forget() {
    found = null;
    choices = [];
    submission = null;
    closing = null;
    earlier = [];
    sent = false;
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
      const unsent = unsentDraft(found);
      choices = unsent.filter((choice) => canChoose(choice, result.data));
      // A Choice that N8N refused also keeps the envelope open, so that the Guest can replace it.
      sent = !!found.votes.length && !unsent.length;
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

  /** Once sent, or when voting ended with some Votes stored, the Guest sees only the envelope. */
  const isSealed = () => !submission && !!found?.votes.length && (sent || isClosed());

  const canChoose = ({ contestId, nomineeId }: Vote, { contests }: Identified) =>
    contests.some(({ id, nominees }) => id === contestId && nominees.some((nominee) => nominee.id === nomineeId));

  /** The Choices from an earlier visit in Contests that still have no Vote. */
  function unsentDraft({ event, guest, contests }: Identified): Vote[] {
    const draft = drafts.load();
    if (draft?.eventId !== event.id || draft.guestId !== guest.id) return [];
    return draft.choices.filter(({ contestId }) => !hasVoted(contestId) && contests.some(({ id }) => id === contestId));
  }

  function setChoice(contestId: string, nomineeId: string | null) {
    if (!found) return;
    choices = choices.filter((choice) => choice.contestId !== contestId);
    if (nomineeId !== null) choices.push({ contestId, nomineeId });
    if (choices.length) drafts.save({ eventId: found.event.id, guestId: found.guest.id, choices });
    else drafts.clear();
  }

  /** N8N holds this Vote, so it is no longer a Choice. */
  function store(vote: Vote) {
    if (found) found = { ...found, votes: [...found.votes, vote] };
    setChoice(vote.contestId, null);
  }

  /** The Contests, or the envelope once it is sealed. */
  function showContests() {
    if (!found) return;
    if (isSealed()) return show({ name: 'sealed', firstName: found.guest.firstName, earlier: earlier.length });
    const chosen = (contestId: string) => choices.some((choice) => choice.contestId === contestId);
    const remaining = found.contests.filter(({ id }) => !hasVoted(id) && !chosen(id)).length;
    show({ name: 'contests', phone: request.phone, data: found, choices, remaining, closed: isClosed(), earlier, submission });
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
    /** Chooses a Nominee, or with `null` none. Nothing is sent. */
    choose(contestId: string, nomineeId: string | null) {
      const contest = found?.contests.find(({ id }) => id === contestId);
      if (!contest || isSealed() || isClosed() || hasVoted(contestId) || submission?.status === 'sending') return;
      if (nomineeId !== null && !contest.nominees.some(({ id }) => id === nomineeId)) return;
      setChoice(contestId, nomineeId);
      showContests();
    },
    /** Asks the Guest to confirm all Choices. */
    review() {
      if (!choices.length || isSealed() || isClosed() || submission) return;
      submission = { status: 'confirm' };
      showContests();
    },
    /** Back to the Choices. While they are being sent, the submission stays and is shown again. */
    cancel() {
      if (!submission) return;
      if (submission.status !== 'sending') submission = null;
      showContests();
    },
    /** Sends the Choices the Guest confirmed, also again after `unanswered`. */
    async send() {
      if (!found || (submission?.status !== 'confirm' && submission?.status !== 'unanswered')) return;
      const { event, guest } = found;
      const { phone } = request;
      const votes = [...choices];
      /** The worst thing that happened: `late` hides `refused`. */
      let problem: 'late' | 'unanswered' | 'refused' | undefined;

      submission = { status: 'sending' };
      showContests();
      const answer = await n8n.vote({ phone, eventId: event.id, votes });
      // The Guest can change the number meanwhile.
      if (found?.guest !== guest) return;

      if (!answer.ok) problem = answer.error.code === 'unavailable' ? 'unanswered' : 'refused';
      else for (const result of answer.data.results) {
        if (!result.error) store(result.vote);
        else if (result.error === 'already_voted') {
          earlier = [...earlier, result.vote.contestId];
          store(result.vote);
        } else if (result.error === 'voting_closed') {
          closing?.close();
          problem = 'late';
        } else problem ??= 'refused';
      }
      submission = problem ? { status: problem } : null;
      sent = !problem;
      showContests();
    },
    /**
     * Ends voting on the page when N8N says that the closing time has passed.
     * Call it often. With `again`, closed voting can also open, after the
     * closing time was extended. What was already sent is left to N8N, which may
     * have stored it in time.
     */
    async checkClosing(options?: { again: boolean }) {
      const watch = closing;
      if (!watch || !request.confirmed) return;
      // The Guest can change the number meanwhile.
      if (!await watch.check(options) || watch !== closing) return;
      // The Guest may believe that choosing was enough.
      if (isClosed() && choices.length && (!submission || submission.status === 'confirm')) submission = { status: 'late' };
      showContests();
    },
    /** Loads everything again, after `unavailable` or `refused`. */
    retry: identify,
    /** Another Guest will use this phone. */
    changeNumber() {
      memory.clear();
      drafts.clear();
      typed = '';
      forget();
      show({ name: 'phone', typed });
    },
  };
}

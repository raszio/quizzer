// What a Guest goes through on the voting page, without the DOM: page.ts draws
// the views and reports what the Guest does.
import type { Identified, N8nClient } from '../n8n/client.ts';
import { normalizePhone } from '../n8n/phone.ts';

export type View =
  /** `typed` is what to put in the field. */
  | { name: 'phone'; typed: string; problem?: 'incomplete' | 'not_found' }
  | { name: 'loading' }
  /** N8N did not answer: the Guest can retry. */
  | { name: 'unavailable' }
  | { name: 'event_not_found' }
  | { name: 'confirm'; firstName: string }
  | { name: 'contests'; phone: string; data: Identified };

/** Where the Guest's phone keeps their number between visits. */
export interface PhoneMemory {
  load(): string | null;
  save(phone: string): void;
  clear(): void;
}

export interface SessionOptions {
  n8n: Pick<N8nClient, 'identify'>;
  memory: PhoneMemory;
  /** Without it, the active Event. */
  eventId?: string;
  show(view: View): void;
}

export type Session = ReturnType<typeof createSession>;

export function createSession({ n8n, memory, eventId, show }: SessionOptions) {
  let typed = '';
  /** The number to look up, and whether its owner already said the name is theirs. */
  let request = { phone: '', confirmed: false };
  let found: Identified | null = null;
  let busy = false;

  async function identify() {
    if (busy) return;
    busy = true;
    found = null;
    show({ name: 'loading' });
    const result = await n8n.identify({ phone: request.phone, eventId });
    busy = false;
    if (result.ok) {
      found = result.data;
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

  function showContests() {
    if (found) show({ name: 'contests', phone: request.phone, data: found });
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
      found = null;
      show({ name: 'phone', typed });
    },
    /** Asks N8N again after `unavailable`. */
    retry: identify,
    /** Another Guest will use this phone. */
    changeNumber() {
      memory.clear();
      typed = '';
      found = null;
      show({ name: 'phone', typed });
    },
  };
}

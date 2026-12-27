// A stand-in for the N8N workflows, following docs/n8n-contract.md.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { isVotingOpen } from '../closing.ts';
import { normalizePhone } from '../phone.ts';
import { mockTables, type Tables } from './data.ts';

const ENDPOINTS = ['identify', 'vote', 'show', 'votes'] as const;
type Endpoint = (typeof ENDPOINTS)[number];

/** Settings that simulate trouble. Fields left out keep their value. */
export interface MockSettings {
  /** Endpoints that answer with status 500; `true` for all. */
  fail?: boolean | Endpoint[];
  /** Milliseconds each answer takes. */
  delayMs?: number;
  /** The moment the mock believes it is; `null` for the real time. */
  now?: string | null;
  /** First restore the data and turn the other settings off. */
  reset?: boolean;
}

export interface Mock {
  /** What to use as PUBLIC_N8N_BASE_URL. */
  baseUrl: string;
  control(settings: MockSettings): void;
  close(): Promise<void>;
}

interface Answer { status: number; body: object }
const ok = (body: object): Answer => ({ status: 200, body });
const refuse = (status: number, error: string, extra?: object): Answer => ({ status, body: { error, ...extra } });
const invalid = () => refuse(400, 'invalid_request');

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());
const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

type Request = Record<string, unknown>;
/** `now` is in milliseconds; `origin` is where the mock serves its photos. */
interface Context { tables: Tables; now: number; origin: string }

const findEvent = ({ events }: Tables, id: string) => events.find((e) => (id ? e.event_id === id : e.active));

const findGuest = ({ guests }: Tables, eventId: string, phone: string) =>
  guests.find((g) => g.event_id === eventId && normalizePhone(g.phone) === phone);

function eventWithContests({ tables, now, origin }: Context, event: Tables['events'][number]) {
  return {
    now: new Date(now).toISOString(),
    event: { id: event.event_id, title: event.title, closesAt: event.closes_at },
    contests: tables.contests.filter((c) => c.event_id === event.event_id).sort(byPosition).map((c) => ({
      id: c.contest_id,
      title: c.title,
      subtitle: c.subtitle || null,
      description: c.description || null,
      nominees: tables.nominees.filter((n) => n.contest_id === c.contest_id).sort(byPosition).map((n) => ({
        id: n.nominee_id, name: n.name, photoUrl: new URL(n.photo_url, origin).href, text: n.text || null,
      })),
    })),
  };
}

const handlers: Record<Endpoint, (body: Request, context: Context) => Answer> = {
  identify(body, context) {
    const { tables } = context;
    const phone = normalizePhone(text(body.phone));
    if (!phone) return invalid();
    const event = findEvent(tables, text(body.eventId));
    if (!event) return refuse(404, 'event_not_found');
    const guest = findGuest(tables, event.event_id, phone);
    if (!guest) return refuse(404, 'guest_not_found');

    const { contests, ...rest } = eventWithContests(context, event);
    const votes = contests.flatMap(({ id }) => {
      const vote = tables.votes.find((v) => v.guest_id === guest.guest_id && v.contest_id === id);
      return vote ? [{ contestId: id, nomineeId: vote.nominee_id }] : [];
    });
    return ok({ guest: { id: guest.guest_id, firstName: guest.first_name }, ...rest, contests, votes });
  },

  vote(body, { tables, now }) {
    const phone = normalizePhone(text(body.phone));
    const eventId = text(body.eventId);
    const votes = (Array.isArray(body.votes) ? body.votes : []).map((vote: Request | null) => (
      { contestId: text(vote?.contestId), nomineeId: text(vote?.nomineeId) }));
    const complete = votes.length && votes.every(({ contestId, nomineeId }) => contestId && nomineeId);
    if (!phone || !eventId || !complete || new Set(votes.map((v) => v.contestId)).size < votes.length) return invalid();
    const event = findEvent(tables, eventId);
    if (!event) return refuse(404, 'event_not_found');
    const guest = findGuest(tables, eventId, phone);
    if (!guest) return refuse(404, 'guest_not_found');

    return ok({ results: votes.map(({ contestId, nomineeId }) => {
      if (!tables.contests.some((c) => c.event_id === eventId && c.contest_id === contestId)) return { error: 'contest_not_found' };
      if (!tables.nominees.some((n) => n.contest_id === contestId && n.nominee_id === nomineeId)) return { error: 'nominee_not_found' };
      const earlier = tables.votes.find((v) => v.guest_id === guest.guest_id && v.contest_id === contestId);
      if (earlier) return { error: 'already_voted', vote: { contestId, nomineeId: earlier.nominee_id } };
      if (!isVotingOpen(event.closes_at, now)) return { error: 'voting_closed', closesAt: event.closes_at };
      tables.votes.push({
        id: tables.votes.length + 1, event_id: eventId, contest_id: contestId, nominee_id: nomineeId,
        guest_id: guest.guest_id, voted_at: new Date(now).toISOString(),
      });
      return { vote: { contestId, nomineeId } };
    }) });
  },

  show(body, context) {
    const password = text(body.password);
    if (!password) return invalid();
    const event = findEvent(context.tables, text(body.eventId));
    if (!event) return refuse(404, 'event_not_found');
    if (event.show_password !== password) return refuse(401, 'wrong_password');
    const guestNames = context.tables.guests.filter((g) => g.event_id === event.event_id).map((g) => g.first_name);
    return ok({ ...eventWithContests(context, event), guestCount: guestNames.length, guestNames });
  },

  votes(body, { tables }) {
    const [password, eventId] = [text(body.password), text(body.eventId)];
    if (!password || !eventId) return invalid();
    const event = findEvent(tables, eventId);
    if (!event) return refuse(404, 'event_not_found');
    if (event.show_password !== password) return refuse(401, 'wrong_password');
    return ok({
      votes: tables.votes.filter((v) => v.event_id === eventId).map((v) => ({
        guestId: v.guest_id, contestId: v.contest_id, nomineeId: v.nominee_id, votedAt: v.voted_at,
      })),
    });
  },
};

/** Starts the mock on this computer. Port 0 picks a free one. */
export async function startMock({ port }: { port: number }): Promise<Mock> {
  let tables = mockTables();
  let fail: boolean | Endpoint[] = false;
  let delayMs = 0;
  let now: number | null = null;

  function control(settings: MockSettings) {
    const problem = settingsProblem(settings);
    if (problem) throw new TypeError(problem);
    if (settings.reset) {
      tables = mockTables();
      fail = false;
      delayMs = 0;
      now = null;
    }
    if (settings.fail !== undefined) fail = settings.fail;
    if (settings.delayMs !== undefined) delayMs = settings.delayMs;
    if (settings.now !== undefined) now = settings.now === null ? null : Date.parse(settings.now);
  }

  async function answer(req: IncomingMessage, path: string): Promise<Answer> {
    if (req.method === 'POST' && path === '/mock') {
      try {
        control(JSON.parse(await read(req)));
        return ok({ ok: true });
      } catch (error) {
        return { status: 400, body: { message: String(error) } };
      }
    }
    const endpoint = ENDPOINTS.find((name) => path === `/webhook/awards-${name}`);
    // Like N8N, which knows a webhook by its path and method. Not in the contract, so there is no `error`.
    if (!endpoint || req.method !== 'POST') return { status: 404, body: { message: 'This webhook is not registered' } };

    const raw = await read(req);
    // Take the answer before the delay: a slow Vote is stored even if the Guest gives up.
    const failing = fail === true || (Array.isArray(fail) && fail.includes(endpoint));
    const result = failing
      ? { status: 500, body: { message: 'Error in workflow' } }
      : handlers[endpoint](parseBody(req, raw), { tables, now: now ?? Date.now(), origin: `http://${req.headers.host}` });
    await wait(delayMs);
    return result;
  }

  const server = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://mock').pathname;
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'OPTIONS, POST');
      res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] ?? '');
      res.writeHead(204).end();
      return;
    }
    const photo = path.match(/^\/photos\/([a-z]+)\.svg$/)?.[1];
    if (photo) return sendPhoto(res, photo);
    try {
      const { status, body } = await answer(req, path);
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
    } catch {
      // The browser went away while sending.
      res.destroy();
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });

  return {
    baseUrl: `http://localhost:${(server.address() as AddressInfo).port}/webhook`,
    control,
    close: () => new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}

function settingsProblem(settings: unknown): string | null {
  if (typeof settings !== 'object' || settings === null || Array.isArray(settings)) return 'Send a JSON object';
  const { fail, delayMs, now, reset, ...unknown } = settings as Record<string, unknown>;
  const isEndpoint = (name: unknown) => ENDPOINTS.some((endpoint) => endpoint === name);
  if (Object.keys(unknown).length) return `Unknown field: ${Object.keys(unknown).join(', ')}`;
  if (fail !== undefined && typeof fail !== 'boolean' && !(Array.isArray(fail) && fail.every(isEndpoint))) return `fail: true, false or a list of ${ENDPOINTS.join(', ')}`;
  if (delayMs !== undefined && !(typeof delayMs === 'number' && delayMs >= 0)) return 'delayMs: a number of milliseconds';
  if (now !== undefined && now !== null && !(typeof now === 'string' && !Number.isNaN(Date.parse(now)))) return 'now: a date and time, or null';
  if (reset !== undefined && typeof reset !== 'boolean') return 'reset: true or false';
  return null;
}

async function read(req: IncomingMessage): Promise<string> {
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) raw += chunk;
  return raw;
}

/** N8N only reads JSON fields from a body that says it is JSON. */
function parseBody(req: IncomingMessage, raw: string): Request {
  if (!req.headers['content-type']?.startsWith('application/json')) return {};
  try {
    return Object(JSON.parse(raw));
  } catch {
    return {};
  }
}

function sendPhoto(res: ServerResponse, name: string) {
  const hue = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0) * 37, 0) % 360;
  res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 8 8">
<rect width="8" height="8" fill="hsl(${hue} 35% 30%)"/><circle cx="4" cy="3" r="1.4" fill="hsl(${hue} 45% 70%)"/>
<path d="M1.2 8a2.8 2.8 0 0 1 5.6 0z" fill="hsl(${hue} 45% 70%)"/>
<text x="4" y="3.45" font-family="sans-serif" font-size="1.3" text-anchor="middle" fill="hsl(${hue} 35% 20%)">${name[0].toUpperCase()}</text>
</svg>`,
  );
}

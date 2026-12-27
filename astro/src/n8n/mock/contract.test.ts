// Keeps docs/n8n-contract.md true: every example in it is sent to the mock and
// run through the code the contract gives for N8N's Code nodes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { exampleTables, mockTables, type Tables } from './data.ts';
import { startMock, type Mock } from './server.ts';

const contract = readFileSync(new URL('../../../../docs/n8n-contract.md', import.meta.url), 'utf8');

type Json = Record<string, unknown>;
interface Example { title: string; path: string; request: Json; status: number; response: Json }

const examples: Example[] = [...contract.matchAll(
  /^#### Example: (.+)$[^#]*?^Request to `([\w-]+)`:\s+```json\n([^`]+)```\s+Response, status `(\d+)`:\s+```json\n([^`]+)```/gm,
)].map(([, title, path, request, status, response]) => ({
  title, path, request: JSON.parse(request), status: Number(status), response: JSON.parse(response),
}));

const headings = [...contract.matchAll(/^#### Example: /gm)].length;

/** The rows of the table printed under `name` in the "Example data" section. */
function documentedRows(name: string): Json[] {
  const section = contract.slice(contract.indexOf('\n## Example data'));
  const table = section.match(new RegExp(`^\`${name}\`\\n\\n((?:\\|.*\\n)+)`, 'm'))?.[1] ?? '';
  const [columns, , ...rows] = table.trim().split('\n').map((line) => line.slice(1, -1).split('|').map((cell) => cell.trim()));
  return rows.map((cells) => Object.fromEntries(columns.map((column, i) => [column, cells[i]])));
}

/** The moment of every request in the examples: the `now` in their responses. */
const NOW = '2026-12-26T15:00:00.000Z';

let mock: Mock;
before(async () => { mock = await startMock({ port: 0 }); });
beforeEach(() => mock.control({ reset: true, now: NOW }));
after(() => mock.close());

test('the contract has examples of every endpoint, and all of them are read here', () => {
  assert.equal(examples.length, headings);
  assert.deepEqual([...new Set(examples.map((e) => e.path))], ['awards-identify', 'awards-vote', 'awards-show', 'awards-votes']);
});

test('the example rows in the contract are the ones the mock holds', () => {
  for (const [name, rows] of Object.entries(exampleTables())) {
    const asText = rows.map((row: object) => Object.fromEntries(
      Object.entries(row).filter(([column]) => column !== 'id').map(([column, value]) => [column, String(value)]),
    ));
    assert.deepEqual(documentedRows(name), asText, name);
  }
});

for (const { title, path, request, status, response } of examples) {
  test(`mock, ${path}: ${title}`, async () => {
    const answer = await fetch(`${mock.baseUrl}/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
    });
    assert.deepEqual({ status: answer.status, response: await answer.json() }, { status, response });
  });

  test(`N8N code, ${path}: ${title}`, () => {
    assert.deepEqual(runWorkflow(path, request, exampleTables()), { status, response });
  });

  test(`N8N code with numbers for IDs, ${path}: ${title}`, () => {
    const { tables, withNumbers } = numericTables();
    assert.deepEqual(runWorkflow(path, withNumbers(request), tables), { status, response: withNumbers(response) });
  });
}

/**
 * The example rows as a CSV import can leave them: IDs, phone numbers and the
 * password are numbers, except in `votes`, where the workflow stores text.
 * `withNumbers` puts the same IDs, as text, in a request or a response.
 */
function numericTables() {
  const example = exampleTables();
  const ids = [
    ...example.events.map((row) => row.event_id), ...example.contests.map((row) => row.contest_id),
    ...example.nominees.map((row) => row.nominee_id), ...example.guests.map((row) => row.guest_id),
  ];
  const numbers = new Map(ids.map((id, i) => [id, 101 + i]));
  const tables = Object.fromEntries(Object.entries(example).map(([name, rows]) => [name, rows.map((row: object) => Object.fromEntries(
    Object.entries(row).map(([column, value]) => {
      const number = numbers.get(value) ?? (column === 'phone' ? Number(value) : undefined);
      return [column, number === undefined ? value : name === 'votes' ? String(number) : number];
    }),
  ))])) as unknown as Tables;
  const withNumbers = (json: Json): Json => JSON.parse(JSON.stringify(json), (_, value) => (numbers.has(value) ? String(numbers.get(value)) : value));
  return { tables, withNumbers };
}

test('N8N code with numbers for IDs: also when the votes hold numbers', () => {
  const { tables, withNumbers } = numericTables();
  for (const vote of tables.votes as unknown as Json[]) for (const id of ['event_id', 'contest_id', 'nominee_id', 'guest_id']) vote[id] = Number(vote[id]);
  for (const title of ['a guest who has voted in one contest', 'second vote in the same contest', 'all votes of an event']) {
    const { path, request, status, response } = examples.find((e) => e.title === title)!;
    assert.deepEqual(runWorkflow(path, withNumbers(request), structuredClone(tables)), { status, response: withNumbers(response) }, title);
  }
});

test('a closing time that cannot be read closes voting, as in the site and the mock', () => {
  const { path, request } = examples.find((e) => e.title === 'votes are stored')!;
  const tables = exampleTables();
  tables.events[0].closes_at = '31/12 às 23h30';
  assert.deepEqual(runWorkflow(path, request, tables), {
    status: 200, response: { results: Array(2).fill({ error: 'voting_closed', closesAt: '31/12 às 23h30' }) },
  });
});

test('N8N code and mock agree on the active Event, used when no Event is given', async () => {
  for (const [path, request] of [
    ['awards-identify', { phone: '+55 (11) 90000-0002' }],
    ['awards-identify', { phone: '11900000002', eventId: null }],
    ['awards-show', { password: 'senha-de-exemplo', eventId: '' }],
    ['awards-votes', { password: 'senha-de-exemplo', eventId: 'gala' }],
  ] as const) {
    const answer = await fetch(`${mock.baseUrl}/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
    });
    // The mock serves the photos itself, so it completes their addresses.
    const body = (await answer.text()).replaceAll(new URL('/photos/', mock.baseUrl).href, '/photos/');
    assert.deepEqual(runWorkflow(path, request, mockTables()), { status: 200, response: JSON.parse(body) });
  }
});

test('N8N code: when equal requests both passed the first check, only one stores the votes', () => {
  const tables = exampleTables();
  const { request, response } = examples.find((e) => e.title === 'votes are stored')!;
  // Both executions read the votes before either stores one.
  const both = [0, 1].map(() => runNode('awards-vote: Decide', nodes(request, tables)));
  const stored = both.map((decided) => decided.map(({ row }) => insert(tables, row as Json)));
  const answers = both.map((decided, i) => confirm(decided, stored[i], tables));
  const refused = (response.results as Json[]).map((result) => ({ error: 'already_voted', ...result }));
  assert.deepEqual(answers, [{ status: 200, response }, { status: 200, response: { results: refused } }]);
});

test('N8N code: a page from before votes were sent together can still send one', () => {
  const tables = exampleTables();
  const vote = { contestId: 'exemplo-risada', nomineeId: 'exemplo-risada-diego' };
  const send = (choice: Json) => runWorkflow('awards-vote', { phone: '11900000001', eventId: 'exemplo', ...choice }, tables);
  assert.deepEqual(send(vote), { status: 200, response: { vote } });
  assert.deepEqual(send({ ...vote, nomineeId: 'exemplo-risada-carla' }), { status: 200, response: { error: 'already_voted', vote } });
  assert.deepEqual(send({ contestId: 'exemplo-risada' }), { status: 400, response: { error: 'invalid_request' } });
});

// Stand-ins for N8N, as far as the contract's code uses it.

/** A clock that stands still at NOW. */
class FixedDate extends Date {
  constructor(value: string = NOW) {
    super(value);
  }
  static now = () => Date.parse(NOW);
}

function nodes(body: Json, tables: Tables): Record<string, object[]> {
  const { events, contests, nominees, guests, votes } = tables;
  // "Always Output Data" gives one empty item when a table has no rows.
  const items = (rows: object[]) => (rows.length ? rows : [{}]);
  return {
    Webhook: [{ body }],
    Events: items(events), Contests: items(contests), Nominees: items(nominees), Guests: items(guests), Votes: items(votes),
  };
}

function runNode(name: string, inputs: Record<string, object[]>): Json[] {
  const code = contract.match(new RegExp(`\`\`\`js\\n(// ${name}\\n[^\`]+)\`\`\``))?.[1];
  assert.ok(code, `no code for ${name}`);
  const $ = (node: string) => {
    const items = inputs[node].map((json) => ({ json: structuredClone(json) }));
    return { all: () => items, first: () => items[0] };
  };
  const output = new Function('$', 'Date', code)($, FixedDate) as { json: Json }[];
  return output.map(({ json }) => json);
}

function insert(tables: Tables, row: Json): Json {
  const stored = { id: tables.votes.length + 1, ...row };
  tables.votes.push(stored as unknown as Tables['votes'][number]);
  return stored;
}

const confirm = (decided: Json[], stored: Json[], tables: Tables): Json =>
  runNode('awards-vote: Confirm', { Decide: decided, 'Insert vote': stored, 'Votes after': tables.votes })[0];

function runWorkflow(path: string, body: Json, tables: Tables): Json {
  const decided = runNode(`${path}: Decide`, nodes(body, tables));
  const answer = decided[0].insert ? confirm(decided, decided.map(({ row }) => insert(tables, row as Json)), tables) : decided[0];
  if (!decided[0].insert) assert.equal(decided.length, 1);
  return { status: answer.status, response: answer.response };
}

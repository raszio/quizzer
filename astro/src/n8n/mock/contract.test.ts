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

let mock: Mock;
before(async () => { mock = await startMock({ port: 0 }); });
beforeEach(() => mock.control({ reset: true }));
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
}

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

test('N8N code: two equal votes that both passed the first check give one success', () => {
  const tables = exampleTables();
  const vote = examples.find((e) => e.title === 'a vote is stored')!;
  // Both executions read the votes before either stores one.
  const [first, second] = [0, 1].map(() => runNode('awards-vote: Decide', nodes(vote.request, tables)));
  const rows = [first, second].map((decided) => insert(tables, decided.row as Json));
  const answers = rows.map((row) => runNode('awards-vote: Confirm', { 'Insert vote': [row], 'Votes after': tables.votes }));
  assert.deepEqual(answers, [
    { status: 200, response: vote.response },
    { status: 409, response: { error: 'already_voted', ...vote.response } },
  ]);
});

// Stand-ins for N8N, as far as the contract's code uses it.

function nodes(body: Json, tables: Tables): Record<string, object[]> {
  const { events, contests, nominees, guests, votes } = tables;
  // "Always Output Data" gives one empty item when a table has no rows.
  const items = (rows: object[]) => (rows.length ? rows : [{}]);
  return {
    Webhook: [{ body }],
    Events: items(events), Contests: items(contests), Nominees: items(nominees), Guests: items(guests), Votes: items(votes),
  };
}

function runNode(name: string, inputs: Record<string, object[]>): Json {
  const code = contract.match(new RegExp(`\`\`\`js\\n(// ${name}\\n[^\`]+)\`\`\``))?.[1];
  assert.ok(code, `no code for ${name}`);
  const $ = (node: string) => {
    const items = inputs[node].map((json) => ({ json: structuredClone(json) }));
    return { all: () => items, first: () => items[0] };
  };
  const output = new Function('$', code)($) as { json: Json }[];
  assert.equal(output.length, 1);
  return output[0].json;
}

function insert(tables: Tables, row: Json): Json {
  const stored = { id: tables.votes.length + 1, ...row };
  tables.votes.push(stored as unknown as Tables['votes'][number]);
  return stored;
}

function runWorkflow(path: string, body: Json, tables: Tables): Json {
  const decided = runNode(`${path}: Decide`, nodes(body, tables));
  const answer = decided.insert
    ? runNode(`${path}: Confirm`, { 'Insert vote': [insert(tables, decided.row as Json)], 'Votes after': tables.votes })
    : decided;
  return { status: answer.status, response: answer.response };
}

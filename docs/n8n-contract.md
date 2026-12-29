# N8N contract

The site has no server ([ADR 0013](adr/0013-browser-calls-n8n-directly.md)). The browser calls four N8N webhooks, and N8N holds all the data. This document is everything you need to build those workflows: the tables, the four endpoints, and the settings that are easy to miss.

All names, phone numbers and passwords here are invented. This repository is public: keep the real ones, and the real N8N address, in N8N and in the site's build settings only.

Until the workflows exist, the site runs against [a local mock](#the-local-mock) that follows this contract.

Statements about how N8N behaves carry a mark: **[docs]** is in the N8N documentation, **[source]** is not documented but was read in N8N's source code, **[unverified]** was found in neither. None was tried on a running N8N. [The last section](#how-the-n8n-statements-were-checked) has the details.

## Overview

| Endpoint | Method and path | Used by | Purpose |
| :-- | :-- | :-- | :-- |
| Identify | `POST {base}/awards-identify` | voting page | Who is this guest, what can they vote in, what have they voted for |
| Vote | `POST {base}/awards-vote` | voting page | Store all votes of a guest, sent together |
| Show | `POST {base}/awards-show` | the Show | Contests, nominees, and the number and names of the guests |
| Votes | `POST {base}/awards-votes` | the Show | Every vote, one row each, without names |

`{base}` is one setting of the site, `PUBLIC_N8N_BASE_URL`. It includes `/webhook`, for example `https://n8n.example.com/webhook`.

Rules for all four:

- Always `POST`, with a JSON body and the header `Content-Type: application/json`. Phone numbers and the password travel in the body, never in the URL, where they would end up in logs and browser history.
- Always answer with JSON.
- `eventId` is optional in Identify and Show. When it is missing, `null` or empty, use the event marked active. It is required in Vote and Votes.
- A refusal has a 4xx status and a body with an `error` code, for example `{ "error": "guest_not_found" }`. The site decides by the `error` code.
- Anything else (no answer, status 500, a body that is not in this contract) means "N8N is unavailable" to the site, which then offers a retry. You do not need to build a response for it.
- Names are case-sensitive: columns are `snake_case`, JSON fields are `camelCase`.

## Tables

Create five N8N Data tables, in the same project as the workflows (the node only sees tables of its own project **[docs]**). Column types are string, number, boolean and date **[docs]**.

N8N adds the columns `id` (a number that counts up), `createdAt` and `updatedAt` to every table by itself **[source]**. Do not create them. The workflows below use `id` to know which vote came first.

Data tables have no "unique" setting **[source]**, so check uniqueness yourself when you load the data.

### `events`

| Column | Type | Content |
| :-- | :-- | :-- |
| `event_id` | string | Short ID, used in links as `?event=`. Lowercase letters, digits and dashes. Unique |
| `title` | string | Name shown on the site |
| `active` | boolean | `true` for exactly one event: the one used when no event ID is sent |
| `closes_at` | string | When voting ends, with its time zone. See [Closing time](#closing-time-and-time-zone) |
| `show_password` | string | Password of the Show. Never return it in a response |

### `contests`

| Column | Type | Content |
| :-- | :-- | :-- |
| `contest_id` | string | Unique across all events |
| `event_id` | string | The event it belongs to |
| `title` | string | Name shown on the site |
| `subtitle` | string | Optional few words under the title, saying what the award is about. Leave it empty for none |
| `description` | string | Optional short text under the title and subtitle. Leave it empty for none |
| `position` | number | Order in the event: 1, 2, 3… |

### `nominees`

| Column | Type | Content |
| :-- | :-- | :-- |
| `nominee_id` | string | Unique across all contests. Someone nominated in two contests has two rows with two IDs |
| `contest_id` | string | The contest it belongs to |
| `name` | string | Name shown on the site |
| `photo_url` | string | Public `https://` address of the photo. See [Photos](#photos) |
| `text` | string | Optional short text. Leave it empty for none |
| `position` | number | Order in the contest: 1, 2, 3… The Show uses it; the voting page lists names alphabetically |

### `guests`

| Column | Type | Content |
| :-- | :-- | :-- |
| `guest_id` | string | Opaque and unique: random characters, not a name, a phone number or anything derived from them. Someone in two events has two rows with two IDs |
| `event_id` | string | The event this guest is invited to |
| `first_name` | string | Shown in "Você é a Ana?" |
| `phone` | string | 11 digits, [normalised](#phone-numbers). Unique within the event |

### `votes`

Starts empty. Only the Vote workflow writes to it.

| Column | Type | Content |
| :-- | :-- | :-- |
| `event_id` | string | The event |
| `contest_id` | string | The contest |
| `nominee_id` | string | The nominee chosen |
| `guest_id` | string | Who voted |
| `voted_at` | string | Moment of the vote in UTC, for example `2026-12-20T23:15:00.000Z` |

If you create a table with **Import CSV** **[docs]**, N8N guesses each column's type from its first value **[source]**, so a column of phone numbers, or of IDs such as `1`, `2`, `3`, becomes a number. Choose string where the import screen lets you **[unverified]**. The code below also works with numbers: it turns every ID into text before it compares or returns it. Only `closes_at` must be a string or a date.

## Rules

### Phone numbers

All guests have Brazilian mobile numbers. The normalised form is 11 digits: a two-digit area code (DDD) and nine digits that start with 9, for example `11900000001`.

To normalise a number:

1. Remove everything that is not a digit.
2. If 13 digits are left and the first two are `55`, remove those two (the country code). Only do this with 13 digits: `55` is also the DDD of part of Rio Grande do Sul, so `55900000001` is already complete.
3. The result must have 11 digits, no zero in the first two, and a 9 in third place. Anything else is not valid.

`+55 (11) 90000-0001`, `11 90000 0001` and `5511900000001` all become `11900000001`.

The site normalises before it sends. N8N does it again, on the number received and on the number in the table, so a number pasted into the table with dashes still matches.

### Closing time and time zone

Write `closes_at` as date, time and offset: `2026-12-31T23:30:00-03:00`. `-03:00` is Brasília time, all year round, since Brazil has no daylight saving time.

Do not leave the offset out: the time would then be read in whatever time zone the server uses. N8N's own default is New York **[docs]**.

N8N returns `closes_at` as it is, and compares it with its own clock, never with a time sent by the site. A vote is accepted before the closing time and refused from that exact moment on. A closing time that cannot be read counts as passed, so check that voting is open after you load an event.

N8N alone decides when voting ends, because the clock of a phone can be wrong. That is why Identify and Show also return `now`, the time in N8N:

- The site works out how far the device's clock is from `now`, and counts down to `closesAt` with that.
- When the closing time passes, the site calls Identify again before it closes voting. So you can extend `closes_at` while people are voting. If N8N does not answer, voting stays open on the page, and N8N refuses late votes.
- If voting has already closed on a page, a later `closes_at` shows up when the guest returns to the page or reloads it.

### Photos

Use JPEG or WebP photos of about 1000 pixels on the long side, or a little more, and **at most 400 KB** each. The Show is made for portraits of 2:3, like film posters, and for wider pictures of couples; square photos also work. Photos straight from a phone have 3 to 8 MB: make them smaller first.

The Show loads every photo before its opening screen, three at a time, and gives each one 20 seconds. The voting page shows only names. The Show never crops a photo, except on the screen with all guests: there it cuts a square out of it, a little below the top, so keep the face in the upper two thirds. To change a photo, give the file a new name, because browsers keep the old one.

### Second votes and double taps

A vote is final. A guest's first vote in a contest counts and every later one is refused with `already_voted`, also when it names the same nominee.

The same vote can arrive twice: a double tap, or a retry after the first answer got lost. If both arrive at the same moment, both can pass the check "has this guest voted?" before either is stored, and no unique rule in the table stops the second one. So there are four safeguards:

1. The site sends all choices in one request, once, when the guest confirms them.
2. The Vote workflow looks for an earlier vote before it stores one.
3. After storing, it reads the votes again. The row with the lowest `id` for this guest and contest is the vote. If that is not the row just stored, the result for that contest is `already_voted`.
4. The extra row can stay in the table. The Votes endpoint returns it, and the site counts only the first row per guest and contest.

Use **Insert**, never **Upsert**: an upsert updates the row that exists **[docs]**, so a second vote would replace the first.

`already_voted` includes the stored vote. When it is the nominee the guest just chose, the site treats the vote as successful, so a retry is always safe.

### CORS

The browser only lets the site read an answer if N8N allows the site's address. In **every** Webhook node, add the option **Allowed Origins (CORS)** **[docs]** with:

```text
https://awards.davi.dev.br,http://localhost:4321
```

The second address is for developing the site; you can remove it before the event. Write each one with `https://` or `http://`, without a path or a slash at the end: N8N compares the whole text **[source]**.

Because the body is JSON, browsers first send a separate `OPTIONS` request (a preflight). The documentation only says that the option covers "non-preflight requests". In the source, N8N answers the preflight by itself, using the same option, for every published webhook **[source]**. You do not build anything for it. If N8N is behind a proxy, the proxy must pass `OPTIONS` requests on and must not add CORS headers of its own **[unverified]**.

## Building the workflows

Build four workflows. They share one shape: read the tables, let one Code node decide the answer, send it.

```text
Webhook → Events → Contests → Nominees → Guests → Votes → Decide → Respond
```

Show and Votes need fewer tables, and Vote has a few more nodes; their sections say which. Name the nodes exactly like this, because the code refers to them.

**Webhook** (Webhook node)

- **HTTP Method**: POST. **Path**: from the table above, for example `awards-identify`.
- **Authentication**: None.
- **Respond**: **Using 'Respond to Webhook' Node** **[docs]**.
- Option **Allowed Origins (CORS)**: as [above](#cors).

**Events**, **Contests**, **Nominees**, **Guests**, **Votes** (five Data table nodes)

- **Resource**: Row. **Operation**: Get. **Data table**: the table of the same name.
- **Conditions**: none. The node accepts that and returns every row **[source]**.
- **Return All**: on. Otherwise you get 50 rows **[source]** and lose votes without any error.
- In the **Settings** tab, turn on **Always Output Data**. Without it, the workflow stops at a table that has no rows, such as `votes` at the start.
- Also turn on **Execute Once**. Without it, the node runs again for each row of the table before it **[docs]**.

**Decide** (Code node)

- **Mode**: Run Once for All Items. **Language**: JavaScript.
- Paste the code from the endpoint below.

**Respond** (Respond to Webhook node)

- **Respond With**: JSON. **Response Body**, as an expression: `{{ $json.response }}`
- Option **Response Code**, as an expression: `{{ $json.status }}`. The option is documented; that it accepts an expression is **[source]**.

Then:

- **Publish** the workflow. Until then only the test URL works, for 120 seconds at a time **[docs]**.
- In the workflow's settings, set **Save successful production executions** to not save. Saved executions hold the phone numbers and the password. Failed ones are worth keeping while you test.

The code reads whole tables. That is fine for one event: dozens of guests, hundreds of votes. N8N reads tables in blocks of 1,000 rows **[source]** and warns that rows can be missed or repeated between blocks while the table changes **[docs]**, so delete old votes before `votes` gets that long.

## Endpoints

The examples use the rows in [Example data](#example-data). Load those rows and each example gives exactly the answer shown, except for `now`, which is the moment of the request.

These errors can come from more than one endpoint:

| Status | `error` | When |
| :-- | :-- | :-- |
| 400 | `invalid_request` | A required field is missing or empty, or the phone number is not valid |
| 404 | `event_not_found` | No event has this ID, or no ID was sent and no event is active |

### 1. Identify

`POST {base}/awards-identify`

| Request field | Type | Rule |
| :-- | :-- | :-- |
| `phone` | string | Required |
| `eventId` | string | Optional. Without it, the active event |

| Response field | Type | Content |
| :-- | :-- | :-- |
| `now` | string | The time in N8N when it answers, in UTC. See [Closing time](#closing-time-and-time-zone) |
| `guest` | object | `id` and `firstName`. Never the phone number |
| `event` | object | `id`, `title` and `closesAt` |
| `contests` | list | By `position`. Each has `id`, `title`, `subtitle` and `description` (`null` if there is none) and `nominees` |
| `contests[].nominees` | list | By `position`. Each has `id`, `name`, `photoUrl` and `text` (`null` if there is none) |
| `votes` | list | One entry per contest this guest has voted in: `contestId` and `nomineeId`. Empty list if none |

Identify also works after the closing time, so that the site can still tell guests whether their envelope is sealed. The site uses `votes` for that, and does not show a guest their votes after they are sent.

| Status | `error` | When |
| :-- | :-- | :-- |
| 400 | `invalid_request` | See above |
| 404 | `event_not_found` | See above |
| 404 | `guest_not_found` | No guest of this event has this number |

#### Example: a guest who has voted in one contest

Request to `awards-identify`:

```json
{ "phone": "11900000002", "eventId": "exemplo" }
```

Response, status `200`:

```json
{
  "now": "2026-12-26T15:00:00.000Z",
  "guest": { "id": "g4t8w1c", "firstName": "Bruno" },
  "event": {
    "id": "exemplo",
    "title": "Evento de Exemplo",
    "closesAt": "2036-12-31T23:30:00-03:00"
  },
  "contests": [
    {
      "id": "exemplo-risada",
      "title": "Melhor Risada",
      "subtitle": "O Alto-Falante",
      "description": "Contagia a sala inteira",
      "nominees": [
        {
          "id": "exemplo-risada-carla",
          "name": "Carla",
          "photoUrl": "https://example.com/fotos/carla.jpg",
          "text": "Ri antes de contar a piada"
        },
        {
          "id": "exemplo-risada-diego",
          "name": "Diego",
          "photoUrl": "https://example.com/fotos/diego.jpg",
          "text": null
        }
      ]
    },
    {
      "id": "exemplo-atraso",
      "title": "Maior Atraso",
      "subtitle": null,
      "description": null,
      "nominees": [
        {
          "id": "exemplo-atraso-bruno",
          "name": "Bruno",
          "photoUrl": "https://example.com/fotos/bruno.jpg",
          "text": null
        },
        {
          "id": "exemplo-atraso-carla",
          "name": "Carla",
          "photoUrl": "https://example.com/fotos/carla.jpg",
          "text": null
        }
      ]
    }
  ],
  "votes": [{ "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-carla" }]
}
```

#### Example: incomplete phone number

Request to `awards-identify`:

```json
{ "phone": "1190000", "eventId": "exemplo" }
```

Response, status `400`:

```json
{ "error": "invalid_request" }
```

#### Example: unknown event

Request to `awards-identify`:

```json
{ "phone": "11900000002", "eventId": "outro" }
```

Response, status `404`:

```json
{ "error": "event_not_found" }
```

#### Example: unknown phone number

Request to `awards-identify`:

```json
{ "phone": "11900000099", "eventId": "exemplo" }
```

Response, status `404`:

```json
{ "error": "guest_not_found" }
```

#### Code for Decide (Identify)

```js
// awards-identify: Decide
const body = $('Webhook').first().json.body ?? {};
const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const rows = (node) => $(node).all().map((item) => item.json)
  .filter((row) => row.id !== undefined).sort((a, b) => a.id - b.id);
const byPosition = (a, b) => Number(a.position) - Number(b.position);
const reply = (status, response) => [{ json: { status, response } }];
const phoneOf = (value) => {
  let digits = text(value).replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('55')) digits = digits.slice(2);
  return /^[1-9]{2}9\d{8}$/.test(digits) ? digits : '';
};

const phone = phoneOf(body.phone);
if (!phone) return reply(400, { error: 'invalid_request' });

const eventId = text(body.eventId);
const event = rows('Events').find((row) =>
  eventId ? text(row.event_id) === eventId : text(row.active) === 'true');
if (!event) return reply(404, { error: 'event_not_found' });

const guest = rows('Guests').find((row) =>
  text(row.event_id) === text(event.event_id) && phoneOf(row.phone) === phone);
if (!guest) return reply(404, { error: 'guest_not_found' });

const contests = rows('Contests').filter((row) => text(row.event_id) === text(event.event_id)).sort(byPosition);
const votes = rows('Votes').filter((row) => text(row.guest_id) === text(guest.guest_id));

return reply(200, {
  now: new Date().toISOString(),
  guest: { id: text(guest.guest_id), firstName: text(guest.first_name) },
  event: { id: text(event.event_id), title: text(event.title), closesAt: event.closes_at },
  contests: contests.map((contest) => ({
    id: text(contest.contest_id),
    title: text(contest.title),
    subtitle: text(contest.subtitle) || null,
    description: text(contest.description) || null,
    nominees: rows('Nominees').filter((row) => text(row.contest_id) === text(contest.contest_id))
      .sort(byPosition)
      .map((row) => ({
        id: text(row.nominee_id), name: text(row.name), photoUrl: text(row.photo_url), text: text(row.text) || null,
      })),
  })),
  // The first vote per contest is the one that counts.
  votes: contests.map((contest) => votes.find((vote) => text(vote.contest_id) === text(contest.contest_id)))
    .filter((vote) => vote)
    .map((vote) => ({ contestId: text(vote.contest_id), nomineeId: text(vote.nominee_id) })),
});
```

### 2. Vote

`POST {base}/awards-vote`

All votes of a guest arrive in one request, and one execution stores them.

| Request field | Type | Rule |
| :-- | :-- | :-- |
| `phone` | string | Required |
| `eventId` | string | Required |
| `votes` | list | Required, with at least one entry and no contest twice |
| `votes[].contestId` | string | Required |
| `votes[].nomineeId` | string | Required |

| Response field | Type | Content |
| :-- | :-- | :-- |
| `results` | list | One entry per entry of `votes`, in the same order |

These problems refuse the whole request, and nothing is stored. Check in this order and stop at the first:

| Status | `error` | When |
| :-- | :-- | :-- |
| 400 | `invalid_request` | See above. Also when `votes` breaks a rule above |
| 404 | `event_not_found` | See above |
| 404 | `guest_not_found` | No guest of this event has this number |

Otherwise the status is 200, and each vote has its own result. A vote that is refused does not stop the others. A stored vote gives `{ "vote": { "contestId", "nomineeId" } }`. For the others, check in this order and stop at the first problem:

| `error` in the result | When | Extra field |
| :-- | :-- | :-- |
| `contest_not_found` | This event has no such contest | |
| `nominee_not_found` | This contest has no such nominee | |
| `already_voted` | This guest already has a vote in this contest | `vote`: the stored vote, `contestId` and `nomineeId` |
| `voting_closed` | The closing time has passed | `closesAt` |

`already_voted` comes before `voting_closed` on purpose. A guest who voted at the last second and lost the answer can retry and learn that the votes were stored.

A guest may vote for themselves.

**Older pages.** Before votes were sent together, the site sent one request per vote, with `contestId` and `nomineeId` next to `phone` instead of `votes`. The code below still accepts that, and answers with the single result instead of `results`, so a page that was opened before the change keeps working. The mock does not. Remove it from Decide and Confirm (`single`) once the new site is published and nobody has an old page open.

#### Example: votes are stored

Request to `awards-vote`:

```json
{
  "phone": "11900000001",
  "eventId": "exemplo",
  "votes": [
    { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-diego" },
    { "contestId": "exemplo-atraso", "nomineeId": "exemplo-atraso-bruno" }
  ]
}
```

Response, status `200`:

```json
{
  "results": [
    { "vote": { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-diego" } },
    { "vote": { "contestId": "exemplo-atraso", "nomineeId": "exemplo-atraso-bruno" } }
  ]
}
```

#### Example: a field is missing

Request to `awards-vote`:

```json
{
  "phone": "11900000001",
  "eventId": "exemplo",
  "votes": [
    { "contestId": "exemplo-risada" }
  ]
}
```

Response, status `400`:

```json
{ "error": "invalid_request" }
```

#### Example: no votes

Request to `awards-vote`:

```json
{
  "phone": "11900000001",
  "eventId": "exemplo",
  "votes": []
}
```

Response, status `400`:

```json
{ "error": "invalid_request" }
```

#### Example: the same contest twice

Request to `awards-vote`:

```json
{
  "phone": "11900000001",
  "eventId": "exemplo",
  "votes": [
    { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-diego" },
    { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-carla" }
  ]
}
```

Response, status `400`:

```json
{ "error": "invalid_request" }
```

#### Example: vote in an unknown event

Request to `awards-vote`:

```json
{
  "phone": "11900000001",
  "eventId": "outro",
  "votes": [
    { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-diego" }
  ]
}
```

Response, status `404`:

```json
{ "error": "event_not_found" }
```

#### Example: unknown guest

Request to `awards-vote`:

```json
{
  "phone": "11900000099",
  "eventId": "exemplo",
  "votes": [
    { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-diego" }
  ]
}
```

Response, status `404`:

```json
{ "error": "guest_not_found" }
```

#### Example: unknown contest, and a nominee of another contest

The third vote is stored.

Request to `awards-vote`:

```json
{
  "phone": "11900000001",
  "eventId": "exemplo",
  "votes": [
    { "contestId": "exemplo-danca", "nomineeId": "exemplo-risada-diego" },
    { "contestId": "exemplo-risada", "nomineeId": "exemplo-atraso-bruno" },
    { "contestId": "exemplo-atraso", "nomineeId": "exemplo-atraso-bruno" }
  ]
}
```

Response, status `200`:

```json
{
  "results": [
    { "error": "contest_not_found" },
    { "error": "nominee_not_found" },
    { "vote": { "contestId": "exemplo-atraso", "nomineeId": "exemplo-atraso-bruno" } }
  ]
}
```

#### Example: second vote in the same contest

Bruno has already voted for Carla and now tries Diego. His vote in the other contest is new.

Request to `awards-vote`:

```json
{
  "phone": "11900000002",
  "eventId": "exemplo",
  "votes": [
    { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-diego" },
    { "contestId": "exemplo-atraso", "nomineeId": "exemplo-atraso-bruno" }
  ]
}
```

Response, status `200`:

```json
{
  "results": [
    { "error": "already_voted", "vote": { "contestId": "exemplo-risada", "nomineeId": "exemplo-risada-carla" } },
    { "vote": { "contestId": "exemplo-atraso", "nomineeId": "exemplo-atraso-bruno" } }
  ]
}
```

#### Example: vote after the closing time

Request to `awards-vote`:

```json
{
  "phone": "11900000001",
  "eventId": "exemplo-fechado",
  "votes": [
    { "contestId": "fechado-foto", "nomineeId": "fechado-foto-elisa" }
  ]
}
```

Response, status `200`:

```json
{
  "results": [
    { "error": "voting_closed", "closesAt": "2025-12-31T23:30:00-03:00" }
  ]
}
```

#### Extra nodes

```text
… → Votes → Decide → May store?
                       ├ true  → Insert vote → Votes after → Confirm → Respond
                       └ false → Respond
```

Decide returns one item per vote to store, so **Insert vote** runs once per row and Confirm sees them all. When there is nothing to store, it returns one item with the answer.

- **May store?** (If node): one condition of type Boolean, `{{ $json.insert }}` **is true**. Both branches end in the same Respond node.
- **Insert vote** (Data table node): **Resource** Row, **Operation** Insert, table `votes`, **Map Each Column Manually** **[docs]**, with the expressions below. Leave the option **Optimize Bulk** off, because it stops the node from returning the new row **[docs]**.
- **Votes after** (Data table node): the same settings as **Votes**.
- **Confirm** (Code node): the second block of code below.

| Column in **Insert vote** | Value, as an expression |
| :-- | :-- |
| `event_id` | `{{ $json.row.event_id }}` |
| `contest_id` | `{{ $json.row.contest_id }}` |
| `nominee_id` | `{{ $json.row.nominee_id }}` |
| `guest_id` | `{{ $json.row.guest_id }}` |
| `voted_at` | `{{ $json.row.voted_at }}` |

#### Code for Decide (Vote)

```js
// awards-vote: Decide
const body = $('Webhook').first().json.body ?? {};
const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const rows = (node) => $(node).all().map((item) => item.json)
  .filter((row) => row.id !== undefined).sort((a, b) => a.id - b.id);
const reply = (status, response) => [{ json: { insert: false, status, response } }];
const phoneOf = (value) => {
  let digits = text(value).replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('55')) digits = digits.slice(2);
  return /^[1-9]{2}9\d{8}$/.test(digits) ? digits : '';
};

const phone = phoneOf(body.phone);
const eventId = text(body.eventId);
// Older pages send one vote per request, without a list.
const single = !Array.isArray(body.votes);
const votes = (single ? [body] : body.votes)
  .map((vote) => ({ contestId: text(vote?.contestId), nomineeId: text(vote?.nomineeId) }));
const complete = votes.length > 0 && votes.every((vote) => vote.contestId && vote.nomineeId);
const repeated = new Set(votes.map((vote) => vote.contestId)).size < votes.length;
if (!phone || !eventId || !complete || repeated) return reply(400, { error: 'invalid_request' });

const event = rows('Events').find((row) => text(row.event_id) === eventId);
if (!event) return reply(404, { error: 'event_not_found' });

const guest = rows('Guests').find((row) =>
  text(row.event_id) === text(event.event_id) && phoneOf(row.phone) === phone);
if (!guest) return reply(404, { error: 'guest_not_found' });

const contests = rows('Contests').filter((row) => text(row.event_id) === text(event.event_id));
const nominees = rows('Nominees');
const earlierVotes = rows('Votes').filter((row) => text(row.guest_id) === text(guest.guest_id));
// Written this way round, a closes_at that is not a valid date counts as closed.
const isOpen = Date.now() < new Date(event.closes_at).getTime();
const votedAt = new Date().toISOString();

const toStore = [];
// One result per vote, in the order of the request. Confirm fills in the ones that are null.
const results = votes.map(({ contestId, nomineeId }) => {
  if (!contests.some((row) => text(row.contest_id) === contestId)) return { error: 'contest_not_found' };
  if (!nominees.some((row) => text(row.contest_id) === contestId && text(row.nominee_id) === nomineeId)) {
    return { error: 'nominee_not_found' };
  }
  const earlier = earlierVotes.find((row) => text(row.contest_id) === contestId);
  if (earlier) return { error: 'already_voted', vote: { contestId, nomineeId: text(earlier.nominee_id) } };
  if (!isOpen) return { error: 'voting_closed', closesAt: event.closes_at };
  toStore.push({
    event_id: text(event.event_id),
    contest_id: contestId,
    nominee_id: nomineeId,
    guest_id: text(guest.guest_id),
    voted_at: votedAt,
  });
  return null;
});

if (!toStore.length) return reply(200, single ? results[0] : { results });
return toStore.map((row) => ({ json: { insert: true, row, results, single } }));
```

#### Code for Confirm (Vote)

```js
// awards-vote: Confirm
const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const { results, single } = $('Decide').first().json;
const stored = $('Insert vote').all().map((item) => item.json);
const after = $('Votes after').all().map((item) => item.json)
  .filter((row) => row.id !== undefined).sort((a, b) => a.id - b.id);

// The rows were stored in the order of the results that are still null.
let next = 0;
const complete = results.map((result) => {
  if (result) return result;
  const row = stored[next++];
  const first = row && after.find((other) =>
    text(other.guest_id) === text(row.guest_id) && text(other.contest_id) === text(row.contest_id));
  if (!first) throw new Error('A stored vote was not found');
  const vote = { contestId: text(first.contest_id), nomineeId: text(first.nominee_id) };
  return text(first.id) === text(row.id) ? { vote } : { error: 'already_voted', vote };
});
return [{ json: { status: 200, response: single ? complete[0] : { results: complete } } }];
```

### 3. Show

`POST {base}/awards-show`

| Request field | Type | Rule |
| :-- | :-- | :-- |
| `password` | string | Required |
| `eventId` | string | Optional. Without it, the active event |

| Response field | Type | Content |
| :-- | :-- | :-- |
| `now` | string | Same as in Identify |
| `event` | object | Same as in Identify. Never the password |
| `contests` | list | Same as in Identify |
| `guestCount` | number | How many guests this event has |
| `guestNames` | list | The `first_name` of each guest of this event. Never with their IDs: Votes returns those, and nobody may learn who voted for whom |

The Show presents all guests after its opening screen. Guests have no photo of their own: the site uses the photo of the nominee whose `name` is exactly the guest's `first_name`, and the initial of the name when there is none. Without `guestNames`, the Show leaves that screen out.

| Status | `error` | When |
| :-- | :-- | :-- |
| 400 | `invalid_request` | See above |
| 404 | `event_not_found` | See above |
| 401 | `wrong_password` | The password is not the event's `show_password`, or that column is empty |

This workflow does not need the **Votes** node.

#### Example: correct password

Request to `awards-show`:

```json
{ "password": "senha-de-exemplo", "eventId": "exemplo-fechado" }
```

Response, status `200`:

```json
{
  "now": "2026-12-26T15:00:00.000Z",
  "event": {
    "id": "exemplo-fechado",
    "title": "Evento Encerrado",
    "closesAt": "2025-12-31T23:30:00-03:00"
  },
  "contests": [
    {
      "id": "fechado-foto",
      "title": "Melhor Foto",
      "subtitle": null,
      "description": null,
      "nominees": [
        {
          "id": "fechado-foto-elisa",
          "name": "Elisa",
          "photoUrl": "https://example.com/fotos/elisa.jpg",
          "text": null
        }
      ]
    }
  ],
  "guestCount": 1,
  "guestNames": ["Ana"]
}
```

#### Example: password missing

Request to `awards-show`:

```json
{ "eventId": "exemplo" }
```

Response, status `400`:

```json
{ "error": "invalid_request" }
```

#### Example: show of an unknown event

Request to `awards-show`:

```json
{ "password": "senha-de-exemplo", "eventId": "outro" }
```

Response, status `404`:

```json
{ "error": "event_not_found" }
```

#### Example: wrong password

Request to `awards-show`:

```json
{ "password": "errada", "eventId": "exemplo" }
```

Response, status `401`:

```json
{ "error": "wrong_password" }
```

#### Code for Decide (Show)

```js
// awards-show: Decide
const body = $('Webhook').first().json.body ?? {};
const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const rows = (node) => $(node).all().map((item) => item.json)
  .filter((row) => row.id !== undefined).sort((a, b) => a.id - b.id);
const byPosition = (a, b) => Number(a.position) - Number(b.position);
const reply = (status, response) => [{ json: { status, response } }];

const password = text(body.password);
if (!password) return reply(400, { error: 'invalid_request' });

const eventId = text(body.eventId);
const event = rows('Events').find((row) =>
  eventId ? text(row.event_id) === eventId : text(row.active) === 'true');
if (!event) return reply(404, { error: 'event_not_found' });
if (text(event.show_password) !== password) return reply(401, { error: 'wrong_password' });
const guests = rows('Guests').filter((row) => text(row.event_id) === text(event.event_id));

return reply(200, {
  now: new Date().toISOString(),
  event: { id: text(event.event_id), title: text(event.title), closesAt: event.closes_at },
  contests: rows('Contests').filter((row) => text(row.event_id) === text(event.event_id)).sort(byPosition)
    .map((contest) => ({
      id: text(contest.contest_id),
      title: text(contest.title),
      subtitle: text(contest.subtitle) || null,
      description: text(contest.description) || null,
      nominees: rows('Nominees').filter((row) => text(row.contest_id) === text(contest.contest_id))
        .sort(byPosition)
        .map((row) => ({
          id: text(row.nominee_id), name: text(row.name), photoUrl: text(row.photo_url), text: text(row.text) || null,
        })),
    })),
  guestCount: guests.length,
  guestNames: guests.map((row) => text(row.first_name)),
});
```

### 4. Votes

`POST {base}/awards-votes`

| Request field | Type | Rule |
| :-- | :-- | :-- |
| `password` | string | Required |
| `eventId` | string | Required |

| Response field | Type | Content |
| :-- | :-- | :-- |
| `votes` | list | One entry per row of the `votes` table for this event, oldest first (lowest `id`). Empty list if none |
| `votes[]` | object | `guestId`, `contestId`, `nomineeId` and `votedAt`. Never a name or a phone number |

Return the rows as they are, without counting and without removing repeated ones. The site counts, and the order tells it which vote came first.

| Status | `error` | When |
| :-- | :-- | :-- |
| 400 | `invalid_request` | See above |
| 404 | `event_not_found` | See above |
| 401 | `wrong_password` | Same as in Show |

This workflow only needs the **Events** and **Votes** nodes.

#### Example: all votes of an event

Request to `awards-votes`:

```json
{ "password": "senha-de-exemplo", "eventId": "exemplo" }
```

Response, status `200`:

```json
{
  "votes": [
    {
      "guestId": "g4t8w1c",
      "contestId": "exemplo-risada",
      "nomineeId": "exemplo-risada-carla",
      "votedAt": "2026-12-20T23:15:00.000Z"
    }
  ]
}
```

#### Example: event missing

Request to `awards-votes`:

```json
{ "password": "senha-de-exemplo" }
```

Response, status `400`:

```json
{ "error": "invalid_request" }
```

#### Example: votes of an unknown event

Request to `awards-votes`:

```json
{ "password": "senha-de-exemplo", "eventId": "outro" }
```

Response, status `404`:

```json
{ "error": "event_not_found" }
```

#### Example: wrong password for the votes

Request to `awards-votes`:

```json
{ "password": "errada", "eventId": "exemplo" }
```

Response, status `401`:

```json
{ "error": "wrong_password" }
```

#### Code for Decide (Votes)

```js
// awards-votes: Decide
const body = $('Webhook').first().json.body ?? {};
const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const rows = (node) => $(node).all().map((item) => item.json)
  .filter((row) => row.id !== undefined).sort((a, b) => a.id - b.id);
const reply = (status, response) => [{ json: { status, response } }];

const password = text(body.password);
const eventId = text(body.eventId);
if (!password || !eventId) return reply(400, { error: 'invalid_request' });

const event = rows('Events').find((row) => text(row.event_id) === eventId);
if (!event) return reply(404, { error: 'event_not_found' });
if (text(event.show_password) !== password) return reply(401, { error: 'wrong_password' });

return reply(200, {
  votes: rows('Votes').filter((row) => text(row.event_id) === text(event.event_id)).map((row) => ({
    guestId: text(row.guest_id),
    contestId: text(row.contest_id),
    nomineeId: text(row.nominee_id),
    votedAt: row.voted_at,
  })),
});
```

## Example data

Load these rows to try the examples, and delete them afterwards. `active` is `false`, so they do not get in the way of the real event.

`events`

| event_id | title | active | closes_at | show_password |
| :-- | :-- | :-- | :-- | :-- |
| exemplo | Evento de Exemplo | false | 2036-12-31T23:30:00-03:00 | senha-de-exemplo |
| exemplo-fechado | Evento Encerrado | false | 2025-12-31T23:30:00-03:00 | senha-de-exemplo |

`contests`

| contest_id | event_id | title | subtitle | description | position |
| :-- | :-- | :-- | :-- | :-- | :-- |
| exemplo-risada | exemplo | Melhor Risada | O Alto-Falante | Contagia a sala inteira | 1 |
| exemplo-atraso | exemplo | Maior Atraso | | | 2 |
| fechado-foto | exemplo-fechado | Melhor Foto | | | 1 |

`nominees`

| nominee_id | contest_id | name | photo_url | text | position |
| :-- | :-- | :-- | :-- | :-- | :-- |
| exemplo-risada-carla | exemplo-risada | Carla | https://example.com/fotos/carla.jpg | Ri antes de contar a piada | 1 |
| exemplo-risada-diego | exemplo-risada | Diego | https://example.com/fotos/diego.jpg | | 2 |
| exemplo-atraso-bruno | exemplo-atraso | Bruno | https://example.com/fotos/bruno.jpg | | 1 |
| exemplo-atraso-carla | exemplo-atraso | Carla | https://example.com/fotos/carla.jpg | | 2 |
| fechado-foto-elisa | fechado-foto | Elisa | https://example.com/fotos/elisa.jpg | | 1 |

`guests`

| guest_id | event_id | first_name | phone |
| :-- | :-- | :-- | :-- |
| g7k2m9x | exemplo | Ana | 11900000001 |
| g4t8w1c | exemplo | Bruno | 11900000002 |
| g9p3q6z | exemplo-fechado | Ana | 11900000001 |

`votes`

| event_id | contest_id | nominee_id | guest_id | voted_at |
| :-- | :-- | :-- | :-- | :-- |
| exemplo | exemplo-risada | exemplo-risada-carla | g4t8w1c | 2026-12-20T23:15:00.000Z |

To try a request without the site, with your own address in place of the example:

```sh
curl -i https://n8n.example.com/webhook/awards-identify \
  -H 'Content-Type: application/json' \
  -H 'Origin: https://awards.davi.dev.br' \
  -d '{"phone":"11900000002","eventId":"exemplo"}'
```

The answer must also have the header `Access-Control-Allow-Origin: https://awards.davi.dev.br`. The examples that store votes only work once; delete the new rows from `votes` to repeat them.

## Known limits

- Whoever knows a guest's phone number can see that guest's first name and votes, and vote for them. This is accepted among friends (ADR 0013).
- Nothing limits how often someone can try a password or a phone number. Use a password that is not easy to guess.
- On N8N Cloud, the plan limits how many workflows run at the same time and the rest wait in a queue; your own server has no limit unless you set one **[docs]**. If everyone votes at once, answers can get slower.

## The local mock

From the root of the repository:

```sh
npm run mock
```

It listens on `http://localhost:5678/webhook`, which is also the value in `astro/.env.example`. Copy that file to `astro/.env` and the site uses the mock. Votes are kept in memory until the mock stops.

Its data is the [Example data](#example-data) above, plus an active event, `gala`, with 30 guests. All events have the password `senha-de-exemplo`. Phone numbers in `gala` run from `11900000001` to `11900000030`.

| To see | Use |
| :-- | :-- |
| A guest with no votes yet | `11900000001` (Ana) |
| A guest with some votes | `11900000002` (Bruno) |
| Two winners (9, 9, 6 and 4 votes) | contest `gala-risada` |
| Fewer than four nominees | contest `gala-atraso` |
| No votes | contest `gala-karaoke` |
| Eight nominees, of which the Show presents four, a repeated vote, and a photo that does not load (the Show asks what to do about it) | contest `gala-churrasco` |
| A closed event | `?event=exemplo-fechado` |

To simulate trouble from the start, in every endpoint:

```sh
npm run mock -- --fail          # every request fails with status 500
npm run mock -- --slow          # every answer takes 5 seconds
npm run mock -- --slow 12000    # … or as many milliseconds as you say
npm run mock -- --port 5680
```

To change it while the mock runs, for example in a browser test, send any of these fields to `/mock`. The others keep their value.

```sh
curl http://localhost:5678/mock -d '{ "fail": ["votes"], "delayMs": 5000 }'
```

| Field | Effect |
| :-- | :-- |
| `fail` | `true`, `false`, or a list of `identify`, `vote`, `show`, `votes` |
| `delayMs` | Delay of each answer. A slow vote is stored before the delay, as if the answer got lost |
| `now` | Pretend it is this moment, for example `"2037-01-01T00:00:00-03:00"` to close voting. `null` for the real time |
| `reset` | `true` first restores the data and turns all of the above off |

## How the N8N statements were checked

Checked on 26 December 2026 against the source of the documentation ([n8n-io/n8n-docs](https://github.com/n8n-io/n8n-docs), commit `10be55e`) and of N8N ([n8n-io/n8n](https://github.com/n8n-io/n8n), commit `9afb6e5`). Your N8N can be older: labels may differ, and behaviour marked **[source]** can change without notice.

| Statement | Mark | Where |
| :-- | :-- | :-- |
| Test and production URLs, publishing, 120 seconds | docs | Webhook node, Workflow development, Common issues |
| **Respond** and **Allowed Origins (CORS)** | docs | Webhook node |
| **Response Code**, **Respond With: JSON** | docs | Respond to Webhook node |
| Status 500 if a workflow fails before it responds; status 200 with a standard message if it ends without responding (the site does not accept that as an answer) | docs | Respond to Webhook node |
| Get, Insert and Upsert, **Return All**, **Optimize Bulk**, reading while the table changes | docs | Data table node, Row operations |
| Tables belong to one project; CSV import | docs | Data tables |
| Column types | docs | MCP server tools reference, `create_data_table` |
| **Always Output Data**, **Execute Once** | docs | Work with nodes |
| `$('Node').all()` and `.first()`; **Run Once for All Items** | docs | Reference previous nodes; Code node |
| The request body is in `$json.body` | docs | Webhook node, option **Only Run If** |
| New York as the default time zone | docs | Workflow settings; Timezone environment variables |
| **Save successful production executions** | docs | Workflow settings |
| Limits on simultaneous executions | docs | Concurrency control; Cloud concurrency |
| Answer to preflight requests; comparison of origins | source | `webhook-request-handler.ts` |
| Columns `id`, `createdAt`, `updatedAt`; no unique rule for columns | source | `data-table-ddl.ts`, `sql-utils.ts` |
| Get without conditions; 50 rows by default; blocks of 1,000 rows | source | `selectMany.ts`, `constants.ts` of the Data table node |
| Expressions in **Response Code**, objects in **Response Body** | source | `RespondToWebhook.node.ts` |
| Type guessing in CSV import | source | `csv-parser.service.ts` |
| Choosing a column's type in the CSV import screen | unverified | |
| How your proxy treats `OPTIONS` requests and CORS headers | unverified | Depends on your server |
| Whether two votes stored at the same instant always become visible in the order of their `id`. If not, both could count as stored; the count is still right, because the site counts the lowest `id` | unverified | |
| The complete workflows on a running N8N | unverified | `npm test -w astro` runs the code blocks against the examples in this document, with stand-ins for the N8N nodes |

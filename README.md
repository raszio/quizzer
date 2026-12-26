# GG Awards

The site of GG Awards 2026, a live awards night for about 30 friends on New Year's Eve. It has two pages, both in Brazilian Portuguese:

- `/`: guests vote on their phones.
- `/show`: the host runs the presentation on a projector and reveals the results.

It is a static site built with [Astro](https://astro.build) and Tailwind CSS v4, published on Cloudflare at `awards.davi.dev.br` ([Deployment](#deployment)). The data (events, contests, nominees, guests and votes) lives in N8N, and the browser calls N8N directly, with no server of our own in between ([ADR 0013](docs/adr/0013-browser-calls-n8n-directly.md)).

On `/`, guests identify themselves, see the contests and cast their votes. On `/show`, the host presents each contest and reveals its results. What is still to be built is in the [open issues](https://github.com/raszio/quizzer/issues). Terms such as Contest, Reveal and Place are defined in [GLOSSARY.md](GLOSSARY.md), and decisions are recorded in [docs/adr/](docs/adr/).

> **This repository is public.** Never commit names, phone numbers, passwords or the real N8N address. Use invented data and `example.com` addresses.

## Commands

You need Node.js 22.19 or newer. Run these from the repo root:

| Command                  | Action                                                   |
| :----------------------- | :------------------------------------------------------- |
| `npm install`            | Install dependencies                                     |
| `npm run dev`            | Start the dev server at `localhost:4321`                 |
| `npm run mock`           | Start a local stand-in for N8N at `localhost:5678`       |
| `npm run build`          | Build the site to `astro/dist/`                          |
| `npm run preview`        | Preview the build locally                                |
| `npm run lint`           | Lint the code with ESLint                                |
| `npm run check -w astro` | Typecheck                                                |
| `npm test -w astro`      | Run the tests (`src/**/*.test.ts`); some build the site, one serves it with Cloudflare's local runtime |

CI runs lint, typecheck, tests and the build on every push to `main` and every pull request.

## N8N

[docs/n8n-contract.md](docs/n8n-contract.md) describes the four webhooks the site calls and how to build them in N8N. `npm run mock` follows the same contract with invented data, and can also [fail or answer slowly](docs/n8n-contract.md#the-local-mock).

The site reads the N8N address from one setting, `PUBLIC_N8N_BASE_URL`, when it is built. To develop against the mock, copy `astro/.env.example` to `astro/.env`. The published site gets it from a build variable (see below), never from this repository. Without it the site still builds, but cannot reach N8N.

## Running the Show

Open `/show` on the computer connected to the projector and type the password. `/show?event=<id>` opens another event. The opening screen appears once all photos have loaded; from then on the Show needs the network only to count votes.

- Right arrow, space, Page Down or a click: next step.
- Left arrow or Page Up: previous step.

A reload returns to the same step, and the password is kept until the browser tab is closed.

Moving on from a contest's nominees counts its votes and starts the reveal. If the count fails, the nominees stay on the screen; move on again to retry. Once counted, a result is fixed in that browser, even if the tab is closed: later votes do not change it.

**After a rehearsal, clear the results**, or the show will repeat them. When the browser has stored results, the opening screen says so at the bottom, with a button to clear them. To return to the opening screen, open `/show` in a new tab.

## Structure

```text
/
├── astro/              # Astro project (npm workspace)
│   ├── public/         # favicon
│   └── src/
│       ├── layouts/    # Layout.astro: the head shared by both pages, including noindex
│       ├── n8n/        # typed client for N8N, phone numbers, and the mock
│       ├── show/       # the Show: steps, screens, photos, counting votes, and what a reload keeps
│       ├── pages/      # index.astro (voting), show.astro (presentation), 404.astro
│       ├── styles/     # global.css: the black and gold role tokens
│       └── voting/     # the voting page: its steps (session.ts) and drawing them (page.ts)
├── cloudflare.config.ts  # how Cloudflare serves the site
├── docs/
│   ├── adr/            # architecture decisions
│   └── n8n-contract.md # the N8N tables and webhooks
└── GLOSSARY.md         # the project's terms
```

## Deployment

The site is a [Cloudflare Worker with static files only](https://developers.cloudflare.com/workers/static-assets/), with no Worker code. Once the repository is connected, Cloudflare builds and publishes every push to `main`. Cloudflare does not wait for the CI workflow, so a push that fails CI is still published if it builds.

[`cloudflare.config.ts`](cloudflare.config.ts) sets the Worker's name, the domain and the 404 page. The N8N address is not in the repository: it is a build variable in Cloudflare.

### Connect Cloudflare (once, by the owner)

You need the Cloudflare account that holds the `davi.dev.br` zone, and admin access to this repository on GitHub. `cloudflare.config.ts` must already be on `main`.

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/workers-and-pages), open **Workers & Pages** and select **Create application**, then **GitHub**.
2. Authorise the **Cloudflare Workers and Pages** app on GitHub. Under **Repository access**, choose **Only select repositories** and pick `raszio/quizzer`.
3. Select the repository and enter these settings, replacing any that Cloudflare fills in:

   | Setting | Value |
   | :-- | :-- |
   | Project (Worker) name | `gg-awards` |
   | Production branch | `main` |
   | Root directory (path) | `/`, the repository root |
   | Build command | `npm run build` |
   | Deploy command | `npx cf deploy astro/dist` |
   | Build variable | `PUBLIC_N8N_BASE_URL`, with the real N8N address up to and including `/webhook`, such as `https://n8n.example.com/webhook` |

   There is no field for the output folder: it is `astro/dist`, in the deploy command. Cloudflare installs the dependencies by itself.
4. Select **Save and Deploy**. If the form had no place for the build variable, add it in the Worker under **Settings** > **Build** > **Build variables and secrets**, then run the build again.
5. In **Settings** > **Build** > **Branch control**, turn off **Enable Preview Builds**. Only `main` is published.
6. Open `https://awards.davi.dev.br/` and `https://awards.davi.dev.br/show`. The certificate can take a few minutes.

Do not create a DNS record for `awards`: the deploy adds the custom domain, and Cloudflare then creates the record and the certificate. If the deploy fails because the name already has a record, check what uses that record before you delete it.

### Change the N8N address

Edit `PUBLIC_N8N_BASE_URL` under **Settings** > **Build** > **Build variables and secrets**, then run a new build. The address is written into the pages during the build, so the change has no effect until then. Anyone who opens the site can read it: it is kept out of the repository, but it is not a secret.

### Check a deployment locally

`npm run build && npx cf deploy astro/dist --dry-run` checks the configuration and the files without a Cloudflare login, and publishes nothing.

## Style

Use role tokens only (`bg-surface`, `text-ink`, `text-primary`, `border-hairline`), defined in `astro/src/styles/global.css`; never write raw colors in pages or components. The tests check that text roles stay readable on the surfaces ([ADR 0002](docs/adr/0002-brand-tokens-in-site-css.md)).

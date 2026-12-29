# GG Awards

The site of GG Awards 2026, a live awards night for about 30 friends on New Year's Eve. It has two pages, both in Brazilian Portuguese:

- `/`: guests vote on their phones.
- `/show`: the host runs the show on a projector and reveals the results.

It is a static site built with [Astro](https://astro.build) and Tailwind CSS v4, published on Netlify at `awards.davi.dev.br` ([Deployment](#deployment)). The data (events, contests, nominees, guests and votes) lives in N8N, and the browser calls N8N directly, with no server of our own in between ([ADR 0013](docs/adr/0013-browser-calls-n8n-directly.md)).

On `/`, guests identify themselves, choose a name in each contest from an alphabetical list they can search, and send all their votes at the end. Until then the choices are kept only on their phone. Sending is final, also for contests left blank: from then on the guest sees only a sealed envelope, on any device, without the contests or their votes. On `/show`, the host presents each contest and reveals its results. What is still to be built is in the [open issues](https://github.com/raszio/quizzer/issues). Terms such as Contest, Reveal and Finalist are defined in [GLOSSARY.md](GLOSSARY.md), and decisions are recorded in [docs/adr/](docs/adr/).

> **This repository is public.** Never commit names, phone numbers, passwords or the real N8N address. Use invented data and `example.com` addresses. One exception: the owner's first name in the site's text "fale com o Davi", which tells guests whom to ask.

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
| `npm test -w astro`      | Run the tests (`src/**/*.test.ts`); one builds the site |

CI runs lint, typecheck, tests and the build on every push to `main` and every pull request.

## N8N

[docs/n8n-contract.md](docs/n8n-contract.md) describes the four webhooks the site calls and how to build them in N8N. `npm run mock` follows the same contract with invented data, and can also [fail or answer slowly](docs/n8n-contract.md#the-local-mock).

The site reads the N8N address from one setting, `PUBLIC_N8N_BASE_URL`, when it is built. To develop against the mock, copy `astro/.env.example` to `astro/.env`. The published site gets it from a variable in Netlify (see [Deployment](#deployment)), never from this repository. Without it the site still builds on your computer and in CI, but cannot reach N8N. On Netlify the build fails.

## Running the Show

Open `/show` on the computer connected to the projector and type the password. `/show?event=<id>` opens another event. The opening screen appears once all photos have loaded; from then on the Show needs the network only to read votes. If photos fail to load, the Show says how many and offers to try again. A nominee without a photo appears with the initial of the name. Keep the photos small ([Photos](docs/n8n-contract.md#photos)), or loading takes long.

- Right arrow, space, Page Down or a click: next step.
- Left arrow or Page Up: previous step.

A reload returns to the same step, and the password is kept until the browser tab is closed. If N8N refuses the password at a reload, type it again: the Show returns to the same step.

After the opening screen comes one with the photos and names of all guests, in alphabetical order. A guest's photo is that of the nominee with exactly the same name, cropped to a square; without one, the initial appears. All other screens show the whole photo, such as a film poster.

Each contest has four screens:

1. The title, subtitle and description, with how many guests have voted.
2. Four nominees: those with the most votes, in the contest's own order. If fewer than four have votes, others are chosen at random. A tie for the last place is also decided at random.
3. The sealed envelope.
4. The winner, or all of them after a tie, with the final standing: the votes of the four nominees with the most, and one entry for all the others who have votes. If more than four win, all of them are named.

After the last contest come a gallery with the winners of every contest and the closing screen. With more than 12 contests, the gallery is a wall of small cards.

One step after the closing screen, the banners start: a loop for the background of the party that fills the screen. Every winner and every other guest has one banner, in alphabetical order, for 7 seconds plus one for every award after the first. It has their photo and all the awards they won, or "Presença de honra" for those without one. Nominees with exactly the same name are the same person; a couple nominated together has its own banner. The loop runs until you go back a step, and asks the browser to keep the screen on. If the computer is set to reduce motion, the banners change without animations.

A bar above the stage says which contest is on.

Moving on from a contest's title counts its votes and starts the reveal, so later votes in that contest no longer count. Once counted, a result, with its four nominees, is fixed in that browser, even if the tab is closed.

The Show reads the votes every minute and keeps the last good copy in the browser. The title screen uses it to say how many guests have voted. A reveal asks for the votes again, and uses the copy if N8N does not answer within 4 seconds. Without a copy, the title stays on the screen; move on again to retry.

A small "Votos das 22:14" in the top right corner means that N8N did not answer: the number of guests who have voted, or the result on the screen, comes from the votes as they were at that time.

If the browser blocks or runs out of storage, the Show still works, but a reload loses the password, the step and the results. Do not use a private window.

**After a rehearsal, clear the results**, or the show will repeat them. This also removes the copy of the votes. When the browser has stored results, the opening screen says so at the bottom, with a button to clear them. To return to the opening screen, open `/show` in a new tab.

## Structure

```text
/
├── astro/              # Astro project (npm workspace)
│   ├── public/         # favicon
│   └── src/
│       ├── assets/     # the fonts, with their licenses
│       ├── components/ # Trophy.astro: the GG trophy
│       ├── layouts/    # Layout.astro: the head shared by both pages, including noindex
│       ├── n8n/        # typed client for N8N, phone numbers, the closing time, and the mock
│       ├── show/       # the Show: moving through the steps (run.ts), screens, the loop of banners, photos, and counting votes
│       ├── pages/      # index.astro (voting), show.astro (the Show), 404.astro
│       ├── styles/     # global.css: the role tokens, fonts and shared utilities
│       ├── testing/    # helpers for the tests
│       ├── storage.ts  # what the browser keeps, with a copy in memory when it cannot
│       └── voting/     # the voting page: its steps (session.ts) and drawing them (page.ts)
├── netlify.toml        # how Netlify builds and serves the site
├── docs/
│   ├── adr/            # architecture decisions
│   └── n8n-contract.md # the N8N tables and webhooks
└── GLOSSARY.md         # the project's terms
```

## Deployment

[Netlify](https://www.netlify.com) hosts the site ([ADR 0014](docs/adr/0014-netlify-hosts-the-site.md)), in the project `davi-gg-awards` of the team `raszio`. Once the repository is linked, Netlify builds and publishes every push to `main`. It does not wait for the CI workflow, so a push that fails CI is still published if it builds. A build that fails publishes nothing, and the previous version stays online.

[`netlify.toml`](netlify.toml) sets the build command, the published folder and the Node.js version, and wins over the same settings in the Netlify UI. The N8N address is not in the repository: it is the variable `PUBLIC_N8N_BASE_URL` in Netlify.

### Connect Netlify (once, by the owner)

You need access to the `raszio` team on Netlify, admin access to this repository on GitHub, and the Cloudflare account that holds the `davi.dev.br` zone. `netlify.toml` must already be on `main`.

1. **Check the N8N address.** In the project `davi-gg-awards`, open the environment variables. `PUBLIC_N8N_BASE_URL` must hold the real address up to and including `/webhook`, such as `https://n8n.example.com/webhook`, in every deploy context: without it a build fails. Leave **Contains secret values** off: the address is written into the pages, so Netlify's secret scanning would fail the build.
2. **Link the repository.** Under **Project configuration** > **Developer settings** > **Continuous deployment**, link the GitHub repository `raszio/quizzer`, with `main` as the production branch. If GitHub asks, give Netlify access to this repository only. Leave the base and package directories empty; the other build settings come from `netlify.toml`.
3. **Check the first deploy.** If linking did not start one, trigger it from the project's **Deploys** page. Then open `https://davi-gg-awards.netlify.app/` and `/show`. The pages load there, but N8N refuses their requests, because it only allows the final domain ([CORS](docs/n8n-contract.md#cors)).
4. **Add the domain.** In the project's domain settings, add the custom domain `awards.davi.dev.br`. Keep the DNS at Cloudflare: do not move the zone to Netlify DNS.
5. **Create the DNS record.** In Cloudflare, in the DNS records of `davi.dev.br`, add:

   | Type | Name | Target | Proxy status |
   | :-- | :-- | :-- | :-- |
   | CNAME | `awards` | `davi-gg-awards.netlify.app` | **DNS only** (grey cloud) |

6. **Check the site.** Open `https://awards.davi.dev.br/` and `https://awards.davi.dev.br/show`. Netlify creates the certificate once it sees the DNS record, which can take a while.

Pull requests may also get a Deploy Preview. It shows the pages, but cannot reach N8N, for the same reason as in step 3.

### Change the N8N address

Edit `PUBLIC_N8N_BASE_URL` in Netlify, then trigger a new deploy. The address is written into the pages during the build, so the change has no effect until then. Anyone who opens the site can read it: it is kept out of the repository, but it is not a secret.

### Check the hosting locally

In a normal clone, not a git worktree, `PUBLIC_N8N_BASE_URL=http://localhost:5678/webhook npx netlify-cli serve --offline` builds the site and serves it as Netlify does, without a login. `/` and `/show` must load, and an unknown address must answer 404 with the site's own page.

## Style

Use role tokens only (`bg-surface`, `text-ink`, `text-primary`, `border-hairline`), defined in `astro/src/styles/global.css`; never write raw colors in pages or components. Headings use Cormorant Garamond and everything else Plus Jakarta Sans, both served by the site. The tests check that text roles stay readable on the surfaces ([ADR 0002](docs/adr/0002-brand-tokens-in-site-css.md)).

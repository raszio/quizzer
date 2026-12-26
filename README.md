# GG Awards

The site of GG Awards 2026, a live awards night for about 30 friends on New Year's Eve. It has two pages, both in Brazilian Portuguese:

- `/`: guests vote on their phones.
- `/show`: the host runs the presentation on a projector and reveals the results.

It is a static site built with [Astro](https://astro.build) and Tailwind CSS v4, meant for Cloudflare at `awards.davi.dev.br`. The data (events, contests, nominees, guests and votes) lives in N8N, and the browser calls N8N directly, with no server of our own in between ([ADR 0013](docs/adr/0013-browser-calls-n8n-directly.md)).

Both pages are placeholders for now; voting and the presentation are built in the [open issues](https://github.com/raszio/quizzer/issues). Terms such as Contest, Reveal and Place are defined in [GLOSSARY.md](GLOSSARY.md), and decisions are recorded in [docs/adr/](docs/adr/).

> **This repository is public.** Never commit names, phone numbers, passwords or the real N8N address. Use invented data and `example.com` addresses.

## Commands

You need Node.js 22.12 or newer. Run these from the repo root:

| Command                  | Action                                                   |
| :----------------------- | :------------------------------------------------------- |
| `npm install`            | Install dependencies                                     |
| `npm run dev`            | Start the dev server at `localhost:4321`                 |
| `npm run mock`           | Start a local stand-in for N8N at `localhost:5678`       |
| `npm run build`          | Build the site to `astro/dist/`                          |
| `npm run preview`        | Preview the build locally                                |
| `npm run lint`           | Lint the code with ESLint                                |
| `npm run check -w astro` | Typecheck                                                |
| `npm test -w astro`      | Run the tests (`src/**/*.test.ts`), one of which builds the site |

CI runs lint, typecheck, tests and the build on every push to `main` and every pull request.

## N8N

[docs/n8n-contract.md](docs/n8n-contract.md) describes the four webhooks the site calls and how to build them in N8N. `npm run mock` follows the same contract with invented data, and can also [fail or answer slowly](docs/n8n-contract.md#the-local-mock).

The site reads the N8N address from one setting, `PUBLIC_N8N_BASE_URL`, when it is built. To develop against the mock, copy `astro/.env.example` to `astro/.env`. For the published site, set it in the build's environment, never in this repository. Without it the site still builds, but cannot reach N8N.

## Structure

```text
/
├── astro/              # Astro project (npm workspace)
│   ├── public/         # favicon
│   └── src/
│       ├── layouts/    # Layout.astro: the head shared by both pages, including noindex
│       ├── n8n/        # typed client for N8N, phone numbers, and the mock
│       ├── pages/      # index.astro (voting), show.astro (presentation)
│       └── styles/     # global.css: the black and gold role tokens
├── docs/
│   ├── adr/            # architecture decisions
│   └── n8n-contract.md # the N8N tables and webhooks
└── GLOSSARY.md         # the project's terms
```

## Style

Use role tokens only (`bg-surface`, `text-ink`, `text-primary`, `border-hairline`), defined in `astro/src/styles/global.css`; never write raw colors in pages or components. The tests check that text roles stay readable on the surfaces ([ADR 0002](docs/adr/0002-brand-tokens-in-site-css.md)).

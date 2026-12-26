# Busca runs in the browser on a MiniSearch index built by Astro

The site is static, so Busca has no server. We build the index at build time from the content collections (one entry per heading section of every Artigo, Página de ajuda and Política, plus the Seções and the services page, read from its Page copy) and search it in the browser with MiniSearch. We chose this over Pagefind because MiniSearch tolerates typos ("dkin" finds DKIM, "gmal" finds Gmail), which matters for a non-technical audience, and because the index comes from the source, so Busca works in `astro dev`.

## Considered Options

- **Pagefind**: indexes the built HTML, splits the index into chunks loaded on demand, and has Portuguese stemming. Rejected because it has no typo tolerance and does not work in `astro dev` without a build.
- **Hosted search (Algolia etc.)**: rejected because it needs an account and keys, sends content to a third party and costs money, for sites of tens to a few hundred pages.

## Consequences

- No Portuguese stemming: "configurar" does not match "configuração". Accents and case are ignored, and prefix matching covers part of the gap.
- The whole index is downloaded the first time someone opens Busca. Revisit Pagefind if it goes over about 200 KB gzip.

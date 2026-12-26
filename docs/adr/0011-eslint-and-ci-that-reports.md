# ESLint for code, and a CI workflow that reports without blocking

Code is linted with ESLint (`eslint.config.mjs` at the repo root): `@eslint/js`, `typescript-eslint` and `eslint-plugin-astro`, all on their recommended rules. Only code is linted: `astro/src` (`.ts` and `.astro`), `astro/integrations`, `astro/scripts` and the config files. Content is not: Artigos, Páginas de ajuda, Políticas and Page copy are edited in the CMS, where an Editor never sees a lint error, and the build already guards them with its schemas, the Locale parity check (0004) and the SEO output checks (0010).

A GitHub Actions workflow (`.github/workflows/ci.yml`) runs on every push to `main` and every pull request: `npm ci`, lint, `astro check` and the unit tests. It does not build the site: Netlify already builds every push and reports the result on the commit and the pull request, and repeating it in CI re-optimized every image on each run, with nothing gained. A newer push cancels the run still going for the same branch, so a burst of CMS saves runs once.

CI reports; it does not gate. `main` has no required checks, because Sveltia saves are direct commits to `main` (0005) and a required check would refuse them. A save that breaks the build still leaves the last good deploy online; Netlify's failed deploy shows on the commit.

## Considered options

- **Biome or oxlint**: rejected. Both lint `.astro` files only partly (frontmatter and scripts), and most of the code is `.astro`.
- **Prettier**: tried and rejected. On the existing code it changed 101 files, mostly by splitting compact markup such as `<li><a …>…</a></li>` over several lines. The current style stays, unenforced.
- **Linting MDX content**: rejected, for the reason above.
- **Required checks on `main`**: rejected, it breaks CMS saves. Required checks on pull request branches only can be added later in the repository settings, with no change to the workflow.
- **Building the site in CI too**: tried and dropped. It duplicated Netlify's build and spent most of each run optimizing images. Caching Astro's image cache between runs would have sped it up, but the build still adds nothing Netlify does not already report.
- **Pre-commit hooks** (lefthook, husky): rejected. One more dependency, and they never run on CMS commits.

## Consequences

- On a private repository CI uses the owner's GitHub Actions minutes. A run takes a minute or two, well inside the free allowance at the pace of CMS saves.
- Lint errors fail CI but not the Netlify build, so a lint error never keeps a deploy off the site.

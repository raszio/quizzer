# ESLint for code, and a CI workflow that also builds the site

Code is linted with ESLint (`eslint.config.mjs` at the repo root): `@eslint/js`, `typescript-eslint` and `eslint-plugin-astro`, all on their recommended rules. A GitHub Actions workflow (`.github/workflows/ci.yml`) runs lint, `astro check`, the tests and the build on every push to `main` and every pull request.

## Considered options

- **Biome or oxlint**: rejected. Both lint `.astro` files only partly (frontmatter and scripts).
- **Prettier**: tried and rejected. It mostly split compact markup over several lines. The current style stays, unenforced.
- **Leaving the build out of CI**: we did this while the build spent minutes optimizing images. The site no longer has that step, so the build takes seconds.

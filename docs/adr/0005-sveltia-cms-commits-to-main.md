# Content is edited in Sveltia CMS, which commits straight to main

Editors change Artigos, Páginas de ajuda, Políticas, Page copy, the Dados da empresa, Scripts and Seções in Sveltia CMS at `/admin/`. Sveltia is git-based: it reads and writes the files in this repository through the GitHub API, so content stays as files that can also be edited by hand or by Claude, and the same setup is repeated across every client site built from this template. Editors sign in with GitHub through the shared `sveltia-cms-auth` Cloudflare Worker (`shared.cmsAuthUrl` in `site.config.ts`), which holds the OAuth app's secret. The CMS config is generated from a template and `site.config.ts` (0012). Every save is a commit to `main`, and Netlify deploys it.

## Considered Options

- **Database or API CMS (Payload, Strapi)**: rejected; content must stay in the repo.
- **GitHub personal access tokens instead of OAuth**: rejected; it does not scale past one Editor or one site.
- **Netlify's built-in GitHub OAuth**: rejected in favour of the Worker that already serves other sites, so client sites do not depend on Netlify for sign-in.
- **Saving to a `content` branch and merging by hand**: rejected; it adds a step to every change. Artigos can still be held back with `draft: true`.

## Consequences

- An Editor needs a GitHub account with write access to the repository, and the organization that owns it must approve the OAuth app.
- The Worker only accepts sign-ins from the domains listed in its `ALLOWED_DOMAINS` variable; each new client site must be added there.
- A save that breaks the build (a missing translation, an unregistered image) leaves the last good deploy online, and the Editor sees nothing in the CMS. Check the Netlify deploy after saving.
- Locales are linked by Sveltia's canonical slug, stored in `translationOf`, so every Artigo carries it, the default-Locale one included (`translationOf` equal to its own slug).
- Bodies are edited as raw MDX. Components such as `<Callout>` and `<Screenshot>` appear as text, because Sveltia's rich-text mode would rewrite them on save.
- `/admin/` is not a page of the site: it is `noindex`, outside the sitemap and Busca, and exempt from the Locale parity check (0004).

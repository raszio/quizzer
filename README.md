# Astro Starter

Starting template for client websites, built with [Astro](https://astro.build) and Tailwind CSS v4. It comes with a CMS ([Sveltia](https://sveltiacms.app)), a blog, a Central de ajuda (help center), Políticas, site search, a contact form, SEO and structured data, a cookie banner, and optional English.

Start a client site with **Use this template** on GitHub, then follow the [setup checklist](#setup-checklist). Domain terms (Page copy, Dados da empresa, asset bucket, Locale…) are defined in [GLOSSARY.md](GLOSSARY.md), and the decisions behind the code are in [docs/adr/](docs/adr/).

## Setup checklist

The template builds as it is, with placeholder values. Until each one is replaced, `npm run build` prints a `[placeholders]` warning for it.

1. **`astro/site.config.ts`** (see [ADR 0012](docs/adr/0012-one-site-config-per-client.md)):
   - `url`: the site's address, e.g. `https://acme.com.br`. It also names the site's folder in the asset bucket (`acme.com.br/assets/`).
   - `repo`: the GitHub repository, as `owner/name`, that the CMS saves to.
   - `contactForm`: the form endpoint, e.g. a [Basin](https://usebasin.com) form. Leave it empty for no form. In the form service, set the redirect after submission to `/sent/`.
   - `bucketAccessKeyId`: see [Image uploads](#image-uploads-aws).
   - `locales`: leave `['pt']`, or see [Languages](#languages).
2. **Dados da empresa** in `astro/src/data/site.json`: name, legal name, CPF / CNPJ, email, WhatsApp (empty hides every WhatsApp button), phones, address, social networks and hours. These can also be edited later in the CMS.
3. **Brand**:
   - Colors and fonts: the role tokens in `astro/src/styles/global.css` (see [ADR 0002](docs/adr/0002-brand-tokens-in-site-css.md)).
   - Logo and favicon: upload `brand/logo.svg`, `brand/logo.png`, `brand/favicon.svg` and `brand/favicon-padding.png` to the site's bucket folder, and register them in `astro/src/data/images.json` (see [Images](#images)). Until the logo is registered, the header and footer show the company name as text.
   - Default share image (optional): `brand/share.png`.
4. **Page copy** in `astro/src/content/pages/pt/`: home, services, contact and the thank-you page (`sent`). It can also be written in the CMS.
5. **Política de privacidade**: `astro/src/content/policies/pt/privacy.mdx` is a generic LGPD template. Get it reviewed by legal counsel, fit it to what the company actually does with data, and delete its notice.
6. **CMS**:
   - Allow the new site's domain in the `sveltia-cms-auth` Worker (`ALLOWED_DOMAINS`).
   - The organization that owns the repo must approve the GitHub OAuth app.
   - Set up image uploads (below).
7. **Netlify**: create the site from the repo. Build command `npm run build`, publish directory `astro/dist`.
8. **Old site** (if there is one): add its old URLs to `redirects` in `astro/astro.config.mjs`.
9. Rename the `name` in the root `package.json` and edit this README for the client.

## Structure

```text
/
├── astro/                     # Astro project (npm workspace)
│   ├── site.config.ts         # what changes per client site: URL, Locales, CMS repo, form, bucket key
│   ├── integrations/          # locale-parity, seo-output, placeholders, admin-index
│   ├── public/admin/          # Sveltia CMS page (its config.yml is generated)
│   └── src/
│       ├── cms/           # config.yml (CMS config template), generate.ts (fills it from site.config.ts)
│       ├── components/    # Section, Faq, Icon, LanguageSwitcher, ...; docs/ for help center pages, blog/ for post cards
│       ├── content/docs/  # help center pages (MDX), content/docs/<locale>/<section>/<slug>.mdx
│       ├── content/blog/  # Artigos (MDX), content/blog/<locale>/<slug>.mdx
│       ├── content/policies/ # Políticas (MDX), content/policies/<locale>/<slug>.mdx
│       ├── content/pages/ # Page copy of the marketing pages (JSON), content/pages/<locale>/<page>.json
│       ├── data/          # site.json + site.ts (Dados da empresa), scripts.json (Scripts and cookie banner), docs-sections.json + docs.ts (Seções), images.json (image registry)
│       ├── i18n/          # locales.ts (Locales and their URLs), ui.ts (interface text), parity.ts (translation check)
│       ├── layouts/
│       ├── lib/
│       ├── pages/         # default-Locale pages (unprefixed); pages/[locale]/ builds every other Locale
│       ├── views/         # page bodies shared by every Locale
│       └── styles/        # global.css: brand tokens
├── docs/
│   ├── adr/               # architecture decisions
│   └── cms/               # IAM policy and CORS rule for CMS image uploads
└── package.json
```

## Commands

Run from the repo root:

| Command                  | Action                                     |
| :----------------------- | :----------------------------------------- |
| `npm install`            | Install dependencies                       |
| `npm run dev`            | Start dev server at `localhost:4321`       |
| `npm run build`          | Build the production site to `astro/dist/` |
| `npm run preview`        | Preview the build locally                  |
| `npm run lint`           | Lint the code with ESLint (not content)    |
| `npm run check -w astro` | Typecheck                                  |
| `npm test -w astro`      | Unit tests (`src/**/*.test.ts`)            |
| `npm run perf:sitespeed` | sitespeed.io crawl of the live site        |
| `npm run perf:unlighthouse` | Lighthouse on every page of the live site |

CI (`.github/workflows/ci.yml`) runs lint, typecheck and tests on every push to `main` and every pull request. It reports on the commit but blocks nothing, so CMS saves still go through (see [ADR 0011](docs/adr/0011-eslint-and-ci-that-reports.md)).

## Brand

Components use role tokens only (`bg-primary`, `text-ink`, `text-action`, `border-hairline`, `bg-surface-alt`), defined once in `astro/src/styles/global.css`. To apply a client's brand, change the values there; never write raw colors in components. Keep text roles at WCAG AA contrast (4.5:1) on the surfaces they sit on.

Icons come from [Lucide](https://lucide.dev/icons), Simple Icons and [flag-icons](https://flagicons.lipis.dev) through `<Icon name="lucide:server" />`, inlined at build time; an unknown name fails the build.

## Content

### Languages

The site is built in the Locales listed in `locales` in `astro/site.config.ts`. The first one is the default, with unprefixed URLs, and every other Locale lives under `/<locale>/`. The template starts in Brazilian Portuguese only (`['pt']`).

To add English, set `locales: ['pt', 'en']` and run `npm run build`. The English pages come from `astro/src/pages/[locale]/`, the UI strings and the placeholder Page copy (`content/pages/en/`) are already translated, and the Language switcher and hreflang links turn on. The build then fails until every page exists in every Locale (see [ADR 0004](docs/adr/0004-full-locale-parity-enforced-at-build.md)); out of the box, that means writing `content/policies/en/privacy.mdx`. The Dados da empresa, the cookie banner text and the Seções already hold `en` values.

- **Interface text** of shared layouts and components (header, footer, Busca, help center chrome) is in `astro/src/i18n/ui.ts`, typed so every Locale has every key.
- **Marketing pages** (home, services, contact, sent) have one layout in `astro/src/views/` and their Page copy in one JSON file per Locale, edited in the CMS (see [ADR 0007](docs/adr/0007-page-copy-out-of-astro-files.md)). Its shape is in `astro/src/content/page-copy.ts`.
- **Content** (MDX) has a folder per Locale. Help center pages and policies keep the same path in every Locale; Artigos have their own slug per Locale.
- Components read the Locale from the URL with `localeOf(Astro.url.pathname)` and build links with `localized('/docs/', locale)`.
- Translated policies show a notice that the default Locale's version governs.

### Optional sections

The blog and the Central de ajuda start empty. Their links stay out of the header and footer until the first Artigo or Página de ajuda exists, and their index pages show a short empty-state message.

### Help center

Pages live in `astro/src/content/docs/<locale>/<section>/<slug>.mdx` and are served at `/docs/<section>/<slug>/`. Sections and their sidebar groups, with their labels per Locale, are declared in `astro/src/data/docs-sections.json` (editable in the CMS); a file in an unknown section or group fails the build. Frontmatter:

```yaml
title: Como acessar sua conta
description: One sentence, shown under the title and in listings.
group: first-steps   # optional, the id of one of the section's groups
order: 1             # position inside the group
```

These components are available in every page without imports: `<Callout type="tip|info|warning" title?>`, `<Screenshot name="docs/..." caption?>` and `<YouTube id title>`. To use data in the text, import it at the top of the MDX file, as the Política de privacidade does with `data/site.ts`.

### Blog

Artigos live in `astro/src/content/blog/<locale>/<slug>.mdx` and are served at `/blog/<slug>/`. The file name is the slug, in the Artigo's language, so renaming a file breaks its URL. Frontmatter:

```yaml
title: Como escolher um domínio
description: One sentence, shown under the title, in listings and in the feed.
date: '2026-11-02'
author: Maria Silva  # optional, defaults to the company name
category: guides     # one of the category ids in content.config.ts (labels in i18n/ui.ts)
cover: blog/como-escolher-um-dominio/cover.webp   # image name or bucket URL; decorative, no alt
draft: true          # optional, hides the Artigo
translationOf: como-escolher-um-dominio  # slug of the default-Locale Artigo: its own slug there, the original's in other Locales
```

`<Callout>`, `<Screenshot>` and `<YouTube>` work in Artigos without imports. The feed is at `/feed.xml` (and `/<locale>/feed.xml`). An author's profiles for structured data go in `astro/src/data/authors.ts`.

### Search

Busca (header icon, Ctrl+K / ⌘K, `/search?q=`) covers help center pages and sections, Artigos, Políticas and the services page. New MDX files are indexed automatically, one entry per H2/H3 heading. Each Locale has its own index, built at `/search-index.json`, and searched in the browser with MiniSearch (see [ADR 0003](docs/adr/0003-client-side-search-with-minisearch.md)).

### Contact form

The contact form posts to `contactForm` in `astro/site.config.ts`, with a hidden `language` field. Without JavaScript, the form service redirects to `/sent/`; with it, the page submits in place.

## CMS

Editors change content in [Sveltia CMS](https://sveltiacms.app) at `/admin/` (see [ADR 0005](docs/adr/0005-sveltia-cms-commits-to-main.md)). It edits the files in this repo through GitHub: every save is a commit to `main`, which Netlify deploys. A save that breaks the build leaves the last good deploy online, so check the Netlify deploy after saving. Bodies are edited as raw MDX: components such as `<Callout>` show as text.

The CMS config is generated: `astro/src/cms/config.yml` is the template, and `/admin/config.yml` is served with the repo, the site URL, the bucket settings and the Locales filled in from `site.config.ts`. `src/cms/config.test.ts` checks the generated config against the content, so run `npm test -w astro` after changing either.

Sign-in goes through the shared `sveltia-cms-auth` Cloudflare Worker (`shared.cmsAuthUrl` in `site.config.ts`), which holds the GitHub OAuth app's client ID and secret. An Editor needs a GitHub account with write access to the repo. To edit locally, run `npm run dev`, open `http://localhost:4321/admin/` and pick "Work with Local Repository".

### Image uploads (AWS)

Uploads go from the Editor's browser straight to the shared asset bucket, into the site's own folder (see [ADR 0006](docs/adr/0006-cms-uploads-straight-to-asset-bucket.md)). Set up once per site:

1. In IAM, create a user for this site only (e.g. `cms-acme-com-br`) with no console access. Attach [`docs/cms/iam-policy.json`](docs/cms/iam-policy.json) as an inline policy, with `DOMAIN` replaced by the site's domain (as in `site.config.ts`, without `www.`). The user can then list, read and upload under `<domain>/assets/img/` and nothing else: no deletes, no other site's folder.
2. Create an access key for that user (use case: application running outside AWS).
3. **Access key ID**: put it in `bucketAccessKeyId` in `astro/site.config.ts`. It is public and safe to commit.
4. **Secret access key**: never commit it and never put it in Netlify. Give it to each Editor privately; the CMS asks for it on the first upload and keeps it in that browser only. To revoke access, deactivate the key and create a new one.
5. Add [`docs/cms/s3-cors-rule.json`](docs/cms/s3-cors-rule.json), with `DOMAIN` replaced, to the bucket's CORS configuration (S3 console, bucket, Permissions, CORS). **Add it next to the existing rules**: the bucket is shared, and saving only this rule, or running `aws s3api put-bucket-cors` with it alone, replaces the other sites' rules.

The CMS shows every image of the site's folder, so an Editor can reuse one. It uploads new images straight into `img/`, names files in lowercase with a random suffix (`foto-1a2b3c4d.png`) so an upload never replaces a master, and stores the image's bucket URL. Images placed in an entry carry their own description: body images are Markdown (`![description](url)`), and `npm run check:images` fails the build on one without a description or outside the site's folder. Covers are decorative and have none.

## Images

Images are not stored in this repo (see [ADR 0001](docs/adr/0001-image-masters-in-shared-asset-bucket.md)). Masters live in the site's folder of the asset bucket and Astro builds optimized derivatives from them.

Editors add images through the CMS (see above). To add one by hand:

1. Pick its folder by purpose and name it in lowercase kebab-case ASCII (no spaces, accents, underscores or size suffixes):

   ```text
   <domain>/assets/
     img/brand/<name>.<ext>          logo, favicon, default share image
     img/shared/<name>.<ext>         used on several pages
     img/pages/<page>/<name>.<ext>   used on one page only
     img/blog/<slug>/<name>.<ext>    Artigo images
     img/docs/<section>-<slug>/<name>.<ext>  help center screenshots
     img/<name>-<suffix>.<ext>       uploaded through the CMS
     files/<topic>/.../<name>.<ext>  downloads (pdf, xlsx, ...)
   ```

   Image formats: `avif`, `jpg`, `png`, `svg`, `webp`. Upload the largest, highest quality version you have. **The bucket does not allow deletes**, so get the name right before uploading.
2. Copy the file into the mounted bucket folder (`ASSETS_BUCKET_DIR`, see `astro/.env.example`).
3. If no entry owns it (brand, shared or page images, `<Screenshot>`), register it in `astro/src/data/images.json` with alt text in every Locale of the site (`""` for decorative images):

   ```json
   { "images": { "brand/logo.svg": { "alt": { "pt": "Acme", "en": "Acme" } } } }
   ```

   An image placed in an entry as a cover or a Markdown image is not registered.
4. Use it by image name:

   ```astro
   <RemoteImage name="shared/equipe.webp" width={640} />
   ```

   `width` is the largest width the image is displayed at (its container's max width); derivatives are generated up to 2x that. Use `layout="full-width"` for edge-to-edge images, `sizes` for grid columns, and `priority` on the one above-the-fold image of a page.

`npm run check:images` runs before every build. It fails when a registered image is missing from the bucket or breaks the naming rules, and, when `ASSETS_BUCKET_DIR` is set, when any file in the site's folder breaks them. It also lists images that are neither registered nor placed in an entry.

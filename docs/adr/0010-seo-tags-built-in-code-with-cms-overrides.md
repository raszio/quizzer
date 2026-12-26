# SEO tags and structured data are built in code, with a few CMS overrides

Every page's meta tags, Open Graph tags and schema.org JSON-LD come from one `Seo.astro` component and pure builders in `src/lib/structured-data.ts`, typed with `schema-dts` (types only, nothing shipped). No Astro SEO library: they wrap the easy part (printing tags) and leave the hard parts to us anyway (hreflang across localized slugs, the share image derivative, fallbacks from CMS overrides, a linked `@graph`).

Editors never write structured data. It is derived from fields entries already have. The CMS gets one optional, collapsed `seo` object on Artigos, Páginas de ajuda, Políticas and every Page copy file, with three overrides: `title` (the `<title>`), `image` (the share image) and `noindex`. There is no description override, since every entry already has a `description`. Pages that must never be indexed (Busca, the contact form's thank-you page) stay `noindex` in code whatever the field says.

## Structured data

- Every page: `Organization` and `WebSite`, defined once in a `@graph` and referenced by `@id`. `Organization` is built from the Dados da empresa (0008): legal name, CNPJ (`taxID`), the parts of the address that are filled in, email and phone, a `contactPoint`, `knowsLanguage` with the site's Locales, the logo once `brand/logo.png` is registered, and the social profiles as `sameAs`. It is an `Organization`, not a `LocalBusiness`; a client with a walk-in shop may switch it, with opening hours structured to match. No `areaServed`, since setting it would limit the area.
- Artigos: `BlogPosting`. The author is a `Person` who `worksFor` the Organization, with their personal profile as `sameAs` (kept in `src/data/authors.ts`, keyed by name; an unknown author gets name only). The company page never stands in for a person.
- Páginas de ajuda: `TechArticle`.
- A page selling one service can add a `Service` with `Offer` prices (`service()` in `src/lib/structured-data.ts`); the template's services page does not.
- Every page below home: `BreadcrumbList`.
- No `FAQPage` (Google only shows it for government and health sites) and no sitelinks search box (retired by Google).

## Modified dates

Artigos, Páginas de ajuda and Políticas take their modified date from the last git commit of their entry file, read for every file in one `git log` call at the start of the build. The date feeds `dateModified`, `article:modified_time` and the sitemap's `lastmod`. Marketing pages get no modified date, since their copy and layout span several files. An Artigo shows "Atualizado em" only when that date falls on a later day than its publish date. A Política's visible "Last updated" stays as the editor writes it: it is the legal date, and free text.

Commits listed in `astro/.git-dates-ignore-revs` do not count: ones that touch content without changing what it says, such as migrating a client's old site, a reformat or a mass fix of links. Without that list, every migrated Artigo would read "Atualizado em" the day of the migration. The list holds full hashes, so a branch that adds commits to it must be merged, not squashed or rebased.

On Netlify (`CI` set) a shallow clone fails the build, since every date would be wrong. A file that is not committed yet (local dev) falls back to its publish date, or to no date.

## Share image

Every share image is a 1200×630 JPEG derivative of a master, cropped to fill, so `og:image:width`/`height` are always known (JPEG because some crawlers reject WebP and AVIF). The default share image is `brand/share.png`, used once it is registered in `images.json`; until then pages without their own share image have no `og:image`.

## Sitemap and output checks

`@astrojs/sitemap` is replaced by a small integration that runs after the build and reads every built page, as `localeParity` does. The built HTML is the only source: a page with `noindex` or a redirect is left out, `lastmod` comes from the page's own modified-date meta tag, and hreflang alternates come from its `<link rel="alternate">` tags. The hard-coded noindex list in `astro.config.mjs` goes away.

The same pass fails the build when an indexable page has no title or description, a description over 160 characters, other than exactly one `ld+json` block, a block that does not parse, or an `og:image` without width and height.

## Considered options

- **Generating a share image per page at build time** (satori + resvg): left for later. One default share image, a master in the asset bucket, covers pages without their own.
- **Keeping `@astrojs/sitemap`**: rejected. It cannot see the CMS `noindex` override or git dates without re-deriving, in `astro.config.mjs`, how entries map to URLs.
- **A manual "updated" date on Artigos**: rejected in favour of the date of the entry file's last git commit, so nobody has to remember to set it. A typo fix also moves the date.

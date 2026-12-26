# Editors add site-wide scripts in the CMS, optionally gated by a consent banner

Editors can paste third-party code (analytics, chat widgets, pixels) into the site from the CMS, in a Scripts file of the `data` collection kept apart from the Dados da empresa. Each script is placed in the `<head>`, at the start of `<body>` or at the end of `<body>`, and is either run on every visit or held until the visitor consents through a cookie banner. The banner has an on/off switch in the CMS, and the footer links to it so a visitor can change their choice at any time.

The template's own pages track nothing, so gating is the Editor's choice per script rather than something the code can decide. Whoever adds a tracker owns keeping the Política de privacidade true.

## Decisions

- Pasted code renders verbatim, only in production builds, on every page of every Locale. The CMS page at `/admin/` has its own HTML and never gets it.
- Anyone who can save in the CMS can run code for every visitor. That is accepted: Editors already have write access to the repository. There is no Content Security Policy for now.
- The build fails if a script's HTML is badly unbalanced, such as an unclosed `<script>`. There is no tag allowlist, since tag manager snippets need `<noscript><iframe>`.
- Scripts are a list; each has a name (a CMS label only), a placement, a mode (always or consent) and, when gated, a category: Análise or Marketing. "Necessários" is always on and covers the scripts that always run. Scripts render in list order within their placement.
- A gated script is rendered inert inside a `<template>` in its placement. After consent, a small inline script clones it into live nodes, in order. A gated script at the start of `<body>` therefore runs later than it would ungated.
- With the banner off, gated scripts never run; the build warns when gated scripts exist and the banner is off. Turning the banner off never starts tracking.
- Consent is kept in `localStorage`, not a cookie, as the chosen categories, the date and a version derived from the categories in use. The banner asks again after 12 months or when that set changes. Withdrawing consent reloads the page, since running scripts cannot be unloaded.
- The banner is a bar at the bottom of the page that does not block it, with Aceitar todos, Rejeitar todos and Personalizar given equal weight, and a link to the Política de privacidade. Personalizar opens a dialog with one switch per category in use. Categories with no scripts are not shown. Its text is edited in the CMS per Locale, pre-filled in pt and en.
- The banner shows only when it is on and at least one Script waits for consent; with nothing to ask, it stays hidden.
- The footer links to the Personalizar dialog ("Preferências de cookies") next to the CNPJ, only while the banner is on.
- Google Consent Mode is not supported: a gated tag manager is blocked until consent.
- `/admin/` is disallowed in `robots.txt` and keeps its `noindex` meta. Unlike `/search`, no page links to it, so blocking the crawl does not risk indexing the bare URL from links.

## Consequences

- Adding a tracker can make the Política de privacidade false; the CMS field hint says so. The policy is never generated from the scripts in use.

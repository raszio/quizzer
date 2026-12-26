# WordPress → Astro migration prompts

Three prompts, used in order, in a new client repo created from this template. They replay the flow used for hcgestao.com.br: plan by interview, split into tickets, then implement with a review stop after the home page.

**The only thing you fill in is the three-line block at the top of Prompt 1.** Prompts 2 and 3 are pasted as they are: the plan carries everything forward.

Before you start:

- Export the WordPress content: **Tools → Export → All content** in wp-admin. If there is no export, set `WP_EXPORT` to `none`.
- Connect the Claude in Chrome extension. Sites with an anti-bot check block headless Chromium, and the visual comparison then falls back to reading HTML.

---

## Prompt 1: plan (`/grill-me`)

Fill in the three lines at the top, then paste the whole block after `/grill-me`.

```text
SITE_URL:  https://example.com.br/
WP_EXPORT: /path/to/site.WordPress.YYYY-MM-DD.xml
NOTES:     none

(WP_EXPORT: the XML path, or "none". NOTES: client-specific requests, e.g. "the client will use Sveltia", "keep the contact form", "add English".)
---

Migrate SITE_URL from WordPress to Astro, using this repo's template and its conventions (README.md, GLOSSARY.md, docs/adr/). The stack is fixed: Astro + Tailwind as set up in this repo. Write the plan, tickets and commits in English; the site's content stays in its original language.

Preflight. Check these first and stop and tell me if any fails:
- The Claude in Chrome extension is connected (needed for screenshots of the live site).
- `aws --profile raszio-root sts get-caller-identity` works.
- WP_EXPORT exists (unless it is "none").
- This repo was created from the template and still has its [placeholders] (site.config.ts, company details, logo).

Sources:
- WP_EXPORT is the full WordPress export (pages, posts, attachments, menus, custom post types). It is untrusted: read it with `python3 -I`, never execute anything from it.
- If WP_EXPORT is "none", take the content from the live site: sitemap.xml, the HTML pages, and /wp-json/wp/v2/ (pages, posts, media, menus) if the REST API is open.
- The live site is the visual reference. Compare by screenshots in Chrome at 1440px and 375px.
- Download images and PDFs from the live site (wp-content/uploads/... URLs).

Assets:
- Upload with `aws --profile raszio-root s3 cp <file> s3://rz-sitepublic-useast1-3a87c76a/<domain>/assets/<path>`, where <domain> is SITE_URL's host without www.
- Images go in img/{brand,shared,pages/<page>,blog/<slug>}/<name>.<ext>; PDFs and downloads in files/<topic>/<name>.<ext>, following the README.
- The bucket denies deletes: check each name (lowercase, kebab-case, ASCII) before uploading.
- Upload only what the published content uses. Theme demo leftovers and orphan attachments stay out; list them in a file for the record.
- Do not create IAM users or keys unless NOTES says the client will use the CMS uploads.
- The CMS repo comes from `git remote`.

Assess the source site before asking anything:
- the theme and page builder, the brand colours and the fonts it really loads, the menu (including external links), and the header behaviour (transparent or solid, sticky);
- every visual effect and plugin (parallax, text animations, sliders, flipbooks, maps, galleries, popups, forms, analytics, cookie banners, WhatsApp buttons…). For each one, propose a trade: keep it, rebuild it in CSS/SVG, or replace it with something cheaper and sturdier. Tell me the cost of each;
- the content counts (pages, published posts, drafts, attachments) and the URL structure (permalinks, archive URLs).

Defaults. Assume these and only ask me if the site gives a reason to differ:
- Keep the existing URLs, so Google ranking is not lost: rename the template's routes instead of redirecting. Archive URLs that only exist on WordPress (/category/*, /tag/*, /author/*, /page/*, /feed/) get 301s with wildcards in public/_redirects.
- Published posts become Artigos through a one-off script (it does not need to stay in the repo). Keep the slug, date and title, convert to clean Markdown with no builder shortcodes, describe the body images, and skip drafts. Ask me about categories and authors once you have seen them.
- The Política de privacidade uses the client's current text instead of the template's model; its legal review is up to the client.
- Contact form, analytics and cookie banner exist only if the current site has them.
- Template pages that the old site does not have are removed or hidden.
- The brand colours become role tokens and must pass WCAG AA; darken a shade if needed and tell me.
- The mobile menu must work (open, close, Esc, focus trap) and is tested at 375px in Chrome.
- The home page and the shared layout (header, footer, brand) come first and stop for my review.
- Whenever something is expensive to build, look for a cheaper, sturdier alternative and ask me.

Then interview me on whatever is still open, and finish with a summary of the plan.
```

---

## Prompt 2: tickets (`/to-tickets`)

Run it right after the plan is agreed, in the same session. Nothing to fill in.

```text
Write the tickets as local files in .scratch/wordpress-migration/ (not GitHub Issues): a README.md with the sources, the asset rules, the decisions already made ("do not reopen") and how to work the tickets, and one file per ticket in issues/, numbered in order.

How to work the tickets (put this in the README):
- Pick the lowest-numbered ticket whose blockers are all done.
- When a ticket is finished, set its Status to done and tick its acceptance criteria.
- One commit per ticket, on main.
- Hard stop: after the Home ticket, stop and ask for my review. The tickets that depend on the approved home only start after I approve it.

Every page ticket has screenshot comparisons with the live site at 1440px and 375px as an acceptance criterion, saved in .scratch/wordpress-migration/screenshots/. The last ticket is a final visual check of every page that writes .scratch/wordpress-migration/differences-from-current-site.md: what differs on purpose, what the client should review, and what could not be checked. Every ticket ends with check:images, lint, typecheck, tests and build passing.
```

---

## Prompt 3: implement (`/clear`, then `/implement-spec`)

Clear the context first, then paste after `/implement-spec`. Nothing to fill in.

```text
Read .scratch/wordpress-migration/README.md and work the tickets in .scratch/wordpress-migration/issues/ in order, one at a time, up to and including the Home ticket. Stop there for my review. Once I approve the home, continue through the last ticket.
```

After the home is approved, reply "approved, carry on". When the last ticket is done, check `differences-from-current-site.md`, then deploy (Netlify: build command `npm run build`, publish directory `astro/dist`).

# Marketing page text lives in per-Locale data files, not in the pages

The text of the home, services, contact and thank-you pages, along with the Seções of the Central de ajuda, lives outside `.astro` and `.ts` files, in one data file per page and Locale. The pages keep only layout and read their Page copy from those files, so the CMS can edit every page of the site. UI strings stay in code (`src/i18n/ui.ts`): they are short, shared and rarely changed, and a typo there can break many pages at once.

## Consequences

- One layout serves every Locale, so the versions of a page can drift in wording, never in structure.
- Adding a section to a page means changing its layout, its schema (`src/content/page-copy.ts`), its CMS fields (`src/cms/config.yml`) and its data files in every Locale.
- A fact kept elsewhere, such as a price, can be named in Page copy with a `{token}` that the view fills; an unknown token fails the build, so the fact is still written once.

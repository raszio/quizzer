# One site config per client site, with English opt-in

This repository is a template: every client site starts from it with "Use this template" on GitHub. What changes from one client to the next is kept in one file, `astro/site.config.ts`: the site URL, the Locales, the GitHub repository the CMS saves to, the contact form endpoint and the site's asset bucket access key. Everything that used to repeat those values is derived from it:

- `astro.config.mjs` reads the URL and the Locales.
- The asset bucket folder is the site's domain without `www.` (`src/lib/bucket.ts`), so the image base URL and the CMS upload prefix follow the URL.
- The CMS config is generated: `src/cms/config.yml` is a template, and `src/pages/admin/config.yml.ts` serves it at `/admin/config.yml` with the repo, URL, bucket settings and Locales filled in (`src/cms/generate.ts`). Fields written side by side per Locale keep only the site's Locales.
- Infrastructure shared by every client site (the asset bucket and the CMS sign-in Worker) sits apart in `shared`, in the same file.

The template starts in Portuguese only. English is turned on by adding it to `locales`: the English pages are built from `src/pages/[locale]/`, which mirrors the default pages, so turning a Locale on needs no new page files. UI strings and placeholder Page copy already exist in English; the build (0004) then asks for whatever else is missing, such as the English Política de privacidade. The default Locale can be any Locale the template knows.

## Considered options

- **An interactive setup script** that asks for the values and writes them: left for later, once a few client sites show which steps really repeat. A setup checklist in `README.md` and the build's placeholder warnings cover it for now.
- **Keeping the CMS config static and checking it with a test**: rejected; a new site would edit the same values in two places.
- **Copied page files per Locale** (`src/pages/en/`): rejected; turning a Locale on would mean copying a dozen files.

## Consequences

- The build warns, without failing, while a placeholder is left: `site.config.ts`, the Dados da empresa, the logo, and the Política de privacidade's template notice (`src/lib/placeholders.ts`).
- Changing a client's domain moves its bucket folder: masters must be copied to the new folder first, since the bucket denies deletes (0001).
- `src/cms/config.test.ts` checks the generated config, not the template.

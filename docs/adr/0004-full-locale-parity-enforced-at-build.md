# Every page exists in every Locale, and the build enforces it

_Amended by 0007: marketing pages now share one layout per page, with Page copy per Locale._

A site is built in the Locales listed in `site.config.ts`: the first is the default, with unprefixed URLs, and every other one lives under `/<locale>/`. The template starts in Brazilian Portuguese only; English is turned on by adding it to the list (0012). On a site with more than one Locale, every page, including every Artigo, Página de ajuda and Política, exists in all of them. Instead of falling back to Portuguese when a translation is missing, the build fails: the `locale-parity` integration reads the built HTML and checks that each page's hreflang links name a built page in every Locale, and that the page links back. The same links feed the Language switcher, so a passing build also means every switcher link works. A site with one Locale prints no hreflang links, shows no Language switcher and skips the check.

We chose this because a half-translated site is worse for a visitor than a smaller one: a switcher that sometimes lands on another language, search results that open pages in the wrong language, and Google pairing pages that are not translations of each other.

## Considered Options

- **Fall back to the default Locale's page with a notice**: rejected because it lets translations drift silently, and the translated site slowly fills with the default language.
- **Hide the switcher, or send it to `/en/`, when a page has no translation**: rejected for the same reason, and because it makes the switcher unpredictable.

## Consequences

- Publishing an Artigo or Página de ajuda means writing it in every Locale in the same change, or the build fails. To hold an Artigo back until its translation is ready, keep every language version a draft (`draft: true`); a published version without its pair fails the build.
- Artigos keep their slug in their own language, so a translation names the default-Locale Artigo it translates (`translationOf`). Other content uses the same path in every Locale.
- Images need alt text in every Locale (`npm run check:images`).
- Translated Políticas are translations for convenience; the default Locale's text governs, and each translation says so.

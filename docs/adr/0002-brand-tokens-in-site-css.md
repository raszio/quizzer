# The look lives in role tokens in the site's CSS

The look, an obsidian stage lit in champagne gold, is a set of role tokens (such as `primary`, `surface`, `surface-alt`, `ink`, `ink-muted`, `control`, `hairline`, `danger`) defined once in `astro/src/styles/global.css` as a Tailwind v4 `@theme`. Pages and components use only role tokens, never raw colors or scale steps, so the look can change in one file.

## Consequences

- Text roles must keep WCAG AA contrast (4.5:1) on the surfaces they sit on. `astro/src/styles/contrast.test.ts` checks this; add a pair there when you add a text role or a surface.
- The site serves its own fonts, Cormorant Garamond for headings and Plus Jakarta Sans for the rest, from `astro/src/assets/fonts/`. They are one file each, with Latin characters only, about 67 KB together. The Show also uses JetBrains Mono, for its eyebrows and counters, and the italic of Cormorant Garamond, about 80 KB more. The voting page must not use these two, so that phones do not download them. Until they load, or if they fail, the device's own fonts are used. We first used only the device's fonts, to download nothing, but then headings looked different from one device to the next.
- The favicon cannot read the tokens, so `astro/public/favicon.svg` repeats the colors.

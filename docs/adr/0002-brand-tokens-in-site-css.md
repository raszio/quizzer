# The look lives in role tokens in the site's CSS

The black and gold look is a set of role tokens (`primary`, `on-primary`, `surface`, `surface-alt`, `ink`, `ink-muted`, `hairline`, `danger`) defined once in `astro/src/styles/global.css` as a Tailwind v4 `@theme`. Pages and components use only role tokens, never raw colors or scale steps, so the look can change in one file.

## Consequences

- Text roles must keep WCAG AA contrast (4.5:1) on the surfaces they sit on. `astro/src/styles/contrast.test.ts` checks this; add a pair there when you add a text role or a surface.
- Fonts are ones the device already has, so nothing is downloaded and headings look slightly different from one device to the next.

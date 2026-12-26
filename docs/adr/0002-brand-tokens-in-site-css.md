# Brand tokens live in the site's CSS, not in a design system package

_Replaces the earlier decision to depend on a shared design system workspace package._

Each client site has its own brand, and no client shares a design system with another, so the template keeps no design system package. The brand is a set of role tokens (`primary`, `action`, `ink`, `hairline`, `surface-alt`, ...) defined once in `astro/src/styles/global.css` as a Tailwind v4 `@theme`. Components use only role tokens, never raw colors or scale steps, so a client's brand is applied by changing the token values and nothing else. The template ships a neutral blue and slate and each device's system font, so there is nothing to download.

## Consequences

- One less build step and no workspace package to keep in step: `npm run dev` and `npm run build` run Astro directly.
- A client with a real design system of its own can still import its tokens into `global.css` and map them to the role tokens.
- A brand font is added per site with the Astro Fonts API, and `--font-body`, `--font-heading` or `--font-mono` pointed at it in `global.css`.
- Text roles must keep WCAG AA contrast (4.5:1) on the surfaces they sit on; check it whenever the values change.

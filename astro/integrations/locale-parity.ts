// Fails the build when a page is missing in a Locale, or its hreflang links
// point at a page that was not built or does not link back
// (docs/adr/0004-full-locale-parity-enforced-at-build.md).
import type { AstroIntegration } from 'astro';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { multilingual, type Alternates } from '../src/i18n/locales.ts';
import { alternatesOf, parityErrors } from '../src/i18n/parity.ts';

export default function localeParity(): AstroIntegration {
  return {
    name: 'locale-parity',
    hooks: {
      'astro:build:done': async ({ dir, pages, logger }) => {
        // One Locale: nothing to keep in step.
        if (!multilingual) return;
        const found = new Map<string, Alternates>();
        for (const { pathname } of pages) {
          const path = `/${pathname}`.replace(/\/?$/, '/');
          const file = new URL(`.${path}index.html`, dir);
          const html = await readFile(fileURLToPath(file), 'utf8').catch(() => undefined);
          const alternates = html && alternatesOf(html);
          if (alternates) found.set(path, alternates);
        }
        const errors = parityErrors(found);
        if (errors.length) {
          for (const e of errors) logger.error(e);
          throw new Error(`locale-parity: ${errors.length} translation problem(s), listed above`);
        }
        logger.info(`${found.size} pages checked, every one exists in every Locale`);
      },
    },
  };
}

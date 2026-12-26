// Warns, without failing, while the site still holds the template's
// placeholder settings (src/lib/placeholders.ts), so a new site builds on day
// one but nobody publishes it by mistake.
import type { AstroIntegration } from 'astro';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteConfig } from '../site.config.ts';
import { placeholderWarnings } from '../src/lib/placeholders.ts';
import company from '../src/data/site.json' with { type: 'json' };
import registry from '../src/data/images.json' with { type: 'json' };

export default function placeholders(): AstroIntegration {
  return {
    name: 'placeholders',
    hooks: {
      'astro:config:done': async ({ config, logger }) => {
        const root = fileURLToPath(config.root);
        const content = await policyFiles(root);
        const warnings = placeholderWarnings({ config: siteConfig, company, images: Object.keys(registry.images), content });
        for (const w of warnings) logger.warn(w);
        if (warnings.length) logger.warn(`${warnings.length} template placeholder(s) left; see the setup checklist in README.md`);
      },
    },
  };
}

/** Every Política, as { path, text }, with paths relative to the Astro project. */
async function policyFiles(root: string) {
  const dir = join(root, 'src/content/policies');
  const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile() && e.name.endsWith('.mdx'));
  return Promise.all(
    files.map(async (e) => {
      const path = join(e.parentPath, e.name);
      return { path: relative(root, path), text: await readFile(path, 'utf8') };
    }),
  );
}

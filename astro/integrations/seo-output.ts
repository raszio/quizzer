// Fails the build when an indexable page's search tags are missing or broken,
// and writes the sitemap from what each built page says about itself
// (docs/adr/0010-seo-tags-built-in-code-with-cms-overrides.md).
import type { AstroIntegration } from 'astro';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pageFacts, seoErrors, sitemap, sitemapIndex, type PageFacts } from '../src/lib/seo-output.ts';

export default function seoOutput(): AstroIntegration {
  let site: URL;
  return {
    name: 'seo-output',
    hooks: {
      'astro:config:done': ({ config }) => {
        if (!config.site) throw new Error('seo-output: set `site` in astro.config.mjs');
        site = new URL(config.site);
      },
      'astro:build:done': async ({ dir, pages, logger }) => {
        const found: PageFacts[] = [];
        const errors: string[] = [];
        for (const { pathname } of pages) {
          const path = `/${pathname}`.replace(/\/?$/, '/');
          const html = await readFile(fileURLToPath(new URL(`.${path}index.html`, dir)), 'utf8').catch(() => undefined);
          const page = html && pageFacts(html);
          if (!page) continue;
          found.push(page);
          errors.push(...seoErrors(path, page));
        }
        if (errors.length) {
          for (const e of errors) logger.error(e);
          throw new Error(`seo-output: ${errors.length} search tag problem(s), listed above`);
        }
        const indexed = found.filter((page) => !page.noindex);
        await writeFile(new URL('sitemap-0.xml', dir), sitemap(indexed));
        await writeFile(new URL('sitemap-index.xml', dir), sitemapIndex(new URL('sitemap-0.xml', site).href));
        logger.info(`${found.length} pages checked, ${indexed.length} in the sitemap`);
      },
    },
  };
}

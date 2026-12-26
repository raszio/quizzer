// How Cloudflare serves the site: static files only, with no Worker code
// (docs/adr/0013-browser-calls-n8n-directly.md). The README explains the
// deployment. The folder to publish, astro/dist, is given to `cf deploy`.
// Do not run `cf init` here: it adds an Astro server adapter that we do not need.
import { defineConfig } from 'cf/config';

export const worker = {
  name: 'gg-awards',
  compatibilityDate: '2026-12-17',
  // Cloudflare creates the DNS record and the certificate on deploy.
  domains: ['awards.davi.dev.br'],
  // An unknown address answers 404 with the page 404.astro.
  assets: { notFoundHandling: '404-page' as const },
};

export default defineConfig({ worker });

// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

/**
 * Without the N8N address the site builds but cannot do anything, so Netlify
 * must not publish it. Local and CI builds do not need the address.
 * @type {import('astro').AstroIntegration}
 */
const requireN8nOnNetlify = {
  name: 'require-n8n-on-netlify',
  hooks: {
    'astro:config:setup'({ command }) {
      if (command !== 'build' || process.env.NETLIFY !== 'true' || process.env.PUBLIC_N8N_BASE_URL?.trim()) return;
      throw new Error('PUBLIC_N8N_BASE_URL is not set in Netlify, so the site could not reach N8N. Set it for every deploy context and deploy again: see "Deployment" in README.md.');
    }
  }
};

// https://astro.build/config
export default defineConfig({
  site: 'https://awards.davi.dev.br',

  // Pages are built as show.html, not show/index.html, so the Show's address
  // is /show, without a slash at the end.
  trailingSlash: 'never',
  build: { format: 'file' },

  integrations: [requireN8nOnNetlify],

  vite: {
    plugins: [tailwindcss()]
  }
});

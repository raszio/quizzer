// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://awards.davi.dev.br',

  // Pages are built as show.html, not show/index.html, so the Show's address
  // is /show, without a slash at the end.
  trailingSlash: 'never',
  build: { format: 'file' },

  vite: {
    plugins: [tailwindcss()]
  }
});

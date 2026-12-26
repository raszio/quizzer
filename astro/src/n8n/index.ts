import { createN8nClient } from './client.ts';

export * from './client.ts';
export * from './closing.ts';
export { normalizePhone } from './phone.ts';

/** The site's connection to N8N. The address is set when the site is built (astro/.env.example). */
export const n8n = createN8nClient(import.meta.env.PUBLIC_N8N_BASE_URL);

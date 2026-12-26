import type { APIRoute } from 'astro';
import { defaultLocale } from '../i18n/locales';
import { buildSearchIndex } from '../lib/search-index';

export const GET: APIRoute = () => buildSearchIndex(defaultLocale);

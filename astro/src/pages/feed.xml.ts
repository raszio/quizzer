import type { APIContext } from 'astro';
import { defaultLocale } from '../i18n/locales';
import { buildFeed } from '../lib/feed';

export const GET = (context: APIContext) => buildFeed(context, defaultLocale);

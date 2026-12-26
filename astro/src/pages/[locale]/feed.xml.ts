import type { APIContext } from 'astro';
import { buildFeed } from '../../lib/feed';
import { localePaths, type Locale } from '../../i18n/locales';

export const getStaticPaths = localePaths;
export const GET = (context: APIContext) => buildFeed(context, context.params.locale as Locale);

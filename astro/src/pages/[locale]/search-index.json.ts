import type { APIContext } from 'astro';
import { buildSearchIndex } from '../../lib/search-index';
import { localePaths, type Locale } from '../../i18n/locales';

export const getStaticPaths = localePaths;
export const GET = (context: APIContext) => buildSearchIndex(context.params.locale as Locale);

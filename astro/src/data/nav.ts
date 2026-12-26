// Which optional sections of the site have content in a Locale. Blog and
// Central de ajuda links show only once the first entry exists, so a site
// that never blogs has no dead link.
import { getPosts } from './blog';
import { flatDocs, getDocsNav } from './docs';
import type { Locale } from '../i18n/locales';

export async function siteSections(locale: Locale) {
  const [posts, nav] = await Promise.all([getPosts(locale), getDocsNav(locale)]);
  return { blog: posts.length > 0, docs: flatDocs(nav).length > 0 };
}

// Loads the Busca engine and index the first time they are needed, so pages
// where nobody searches download neither. Each Locale has its own index.
import type { Search, SearchIndex } from './search';
import { localeOf, localized } from '../i18n/locales';

let loading: Promise<Search> | undefined;

/** Once per page view; later calls reuse the same promise. A failed load can be retried. */
export function loadSearch() {
  loading ??= Promise.all([
    import('./search'),
    fetch(localized('/search-index.json', localeOf(location.pathname))).then((res) => {
      if (!res.ok) throw new Error(`search index: HTTP ${res.status}`);
      return res.json() as Promise<SearchIndex>;
    }),
  ])
    .then(([{ createSearch }, index]) => createSearch(index))
    .catch((err) => {
      loading = undefined;
      throw err;
    });
  return loading;
}

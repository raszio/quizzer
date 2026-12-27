// Small helpers for the texts of both pages.

/** Leaves an unchanged text alone, so that screen readers do not repeat it. */
export function setText(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

/** Stands in for a Nominee's photo. */
export function initialOf(name: string): string {
  return [...name.trim()][0]?.toUpperCase() ?? '';
}

/** In alphabetical order, as a new list. Accents and capitals do not matter. */
export function sortByName<Item extends { name: string }>(items: Item[]): Item[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether `text` has every word of the search, in any order. Accents and capitals do not matter. */
export function matchesSearch(text: string, search: string): boolean {
  const searched = plain(text);
  return plain(search).split(/\s+/).every((word) => searched.includes(word));
}

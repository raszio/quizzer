// Small helpers for the texts of both pages.

/** Leaves an unchanged text alone, so that screen readers do not repeat it. */
export function setText(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

/** Stands in for a Nominee's photo. */
export function initialOf(name: string): string {
  return [...name.trim()][0]?.toUpperCase() ?? '';
}

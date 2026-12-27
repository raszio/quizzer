// The addresses of the two pages, and the Event they name in `?event=`.

/** The Event in the address. Without one, both pages open the active Event. */
export function eventIdIn(address: string): string | undefined {
  return new URL(address).searchParams.get('event')?.trim() || undefined;
}

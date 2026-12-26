// The addresses of the two pages, and the Event they name in `?event=`.

/** The Event in the address. Without one, both pages open the active Event. */
export function eventIdIn(address: string): string | undefined {
  return new URL(address).searchParams.get('event')?.trim() || undefined;
}

/** The voting page of the same Event, for the QR code of the Show. */
export function votingUrl(showUrl: string): string {
  const url = new URL('/', showUrl);
  const eventId = eventIdIn(showUrl);
  if (eventId) url.searchParams.set('event', eventId);
  return url.href;
}

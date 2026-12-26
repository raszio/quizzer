// What the Show tells the audience about voting.

/** From the closing time on, N8N refuses Votes (docs/n8n-contract.md). */
export function isVotingOpen(closesAt: string, now: number): boolean {
  return now < Date.parse(closesAt);
}

/** `eventId` is the one in the Show's address; without it, both pages open the active Event. */
export function votingUrl(showUrl: string, eventId: string | undefined): string {
  const url = new URL('/', showUrl);
  if (eventId) url.searchParams.set('event', eventId);
  return url.href;
}

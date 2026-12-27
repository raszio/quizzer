// Draws the Show's screens from the <template> elements in pages/show.astro.
// Everything from N8N goes in as text, never as HTML.
import { encode } from 'uqr';
import type { Contest, Nominee, ShowData } from '../n8n/client.ts';
import { initialOf } from '../text.ts';
import type { Step } from './steps.ts';

export interface ScreenContext {
  data: ShowData;
  /** By Nominee ID. A Nominee without one gets the substitute. */
  photos: Map<string, HTMLImageElement>;
  votingUrl: string;
}

function fromTemplate(name: string): HTMLElement {
  const template = document.querySelector<HTMLTemplateElement>(`template[data-screen="${name}"]`)!;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
}

const slot = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;

function drawNominee(nominee: Nominee, photo: HTMLImageElement | undefined): HTMLElement {
  const card = fromTemplate('nominee');
  slot(card, 'name').textContent = nominee.name;
  slot(card, 'text').textContent = nominee.text;
  slot(card, 'text').hidden = !nominee.text;
  const initial = slot(card, 'initial');
  if (photo) initial.replaceWith(photo);
  else initial.textContent = initialOf(nominee.name);
  return card;
}

/** Fills a list with Nominees, in one row or two. */
function drawNominees(list: HTMLElement, nominees: Nominee[], photos: ScreenContext['photos']) {
  const rows = nominees.length > 4 ? 2 : 1;
  const columns = Math.ceil(nominees.length / rows);
  list.style.setProperty('--rows', String(rows));
  list.style.setProperty('--columns', String(columns));
  list.append(...nominees.map((nominee, i) => {
    const card = drawNominee(nominee, photos.get(nominee.id));
    card.style.setProperty('--order', String(i));
    // Centre the last row: each empty place moves it by half a column.
    if (rows === 2 && i === columns) card.style.gridColumn = `${2 * columns - nominees.length + 1} / span 2`;
    return card;
  }));
}

const chosen = (contest: Contest, ids: string[]) => contest.nominees.filter(({ id }) => ids.includes(id));

function drawQrCode(svg: HTMLElement, url: string) {
  // Phones need the empty border of 4 modules to find the code.
  const { size, data } = encode(url, { border: 4 });
  const modules = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : [])));
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.querySelector('path')!.setAttribute('d', modules.join(''));
}

export function drawScreen(step: Step, { data, photos, votingUrl }: ScreenContext): HTMLElement {
  const screen = fromTemplate(step.kind);
  switch (step.kind) {
    case 'opening':
    case 'closing':
      slot(screen, 'event').textContent = data.event.title;
      break;
    case 'title':
      slot(screen, 'number').textContent = `Categoria ${data.contests.indexOf(step.contest) + 1} de ${data.contests.length}`;
      slot(screen, 'contest').textContent = step.contest.title;
      slot(screen, 'subtitle').textContent = step.contest.subtitle;
      slot(screen, 'subtitle').hidden = !step.contest.subtitle;
      slot(screen, 'description').textContent = step.contest.description;
      slot(screen, 'description').hidden = !step.contest.description;
      drawQrCode(slot(screen, 'qr'), votingUrl);
      break;
    case 'nominees':
      slot(screen, 'contest').textContent = step.contest.title;
      drawNominees(slot(screen, 'nominees'), chosen(step.contest, step.result.finalistIds), photos);
      break;
    case 'winner': {
      const { votes, winnerIds } = step.result;
      slot(screen, 'contest').textContent = step.contest.title;
      slot(screen, 'votes').textContent = `${votes} ${votes === 1 ? 'voto' : 'votos'}${winnerIds.length > 1 ? ' cada' : ''}`;
      drawNominees(slot(screen, 'nominees'), chosen(step.contest, winnerIds), photos);
      break;
    }
    case 'no-votes':
      slot(screen, 'contest').textContent = step.contest.title;
  }
  return screen;
}

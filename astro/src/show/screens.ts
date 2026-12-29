// Draws the Show's screens, and the frame around them, from the <template>
// elements in pages/show.astro. Everything from N8N goes in as text, never as HTML.
import type { Contest, Nominee, ShowData } from '../n8n/client.ts';
import { initialOf } from '../text.ts';
import type { PlayableBanner } from './banners.ts';
import type { Contender, GrandPrize } from './grand.ts';
import { standingOf } from './standing.ts';
import type { Banner, ContestWinners, GrandKind, PresentedGuest, Step } from './steps.ts';

export interface ScreenContext {
  data: ShowData;
  /** By Nominee ID. A Nominee without one gets the substitute. */
  photos: Map<string, HTMLImageElement>;
}

type Photos = ScreenContext['photos'];

/** More would make the photos too small for a projector. */
const CARDS_PER_ROW = 6;
/** With more cards than this, the gallery is a wall: small cards with the text next to the photo. */
const LARGE_CARDS = 12;
/** Of a film poster, which most photos are: its width divided by its height. */
const POSTER_ASPECT = 2 / 3;
/** A Contest's title with more characters than this is set smaller, so that it is not cut. */
const LONG_TITLE = 40;
/** The same for the name of a Winner, which is set much larger. */
const LONG_NAME = 14;
/** And for the winner of the Grand Prize, set larger still. */
const LONG_GRAND_NAME = 10;
/** With more awards than this, a banner only has room for their titles. */
const AWARDS_WITH_SUBTITLE = 3;
const GRAND_PRIZE = 'Grande Prêmio';

/** Such as "Ana, Bia e Caio". */
const nameList = new Intl.ListFormat('pt-BR');
/** Such as "37,5%". */
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

function fromTemplate(name: string): HTMLElement {
  const template = document.querySelector<HTMLTemplateElement>(`template[data-screen="${name}"]`)!;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
}

const slot = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;

/** Fills a slot, or hides it when there is no text. */
function fill(root: HTMLElement, name: string, text: string | null) {
  const element = slot(root, name);
  element.textContent = text;
  element.hidden = !text;
}

function fillTitle(screen: HTMLElement, { title }: Contest) {
  const element = slot(screen, 'contest');
  element.textContent = title;
  element.toggleAttribute('data-long', title.length > LONG_TITLE);
}

const twoDigits = (number: number) => String(number).padStart(2, '0');

/** Such as "Categoria 01 de 05". */
const numberOf = (contest: Contest, { contests }: ShowData) =>
  `Categoria ${twoDigits(contests.indexOf(contest) + 1)} de ${twoDigits(contests.length)}`;

function photoOf(nominee: Nominee, photos: Photos): HTMLElement {
  return photos.get(nominee.id) ?? substituteFor(nominee.name);
}

/** One photo of a person: that of the first Nominee who has one. */
function photoOfPerson({ name, nominees }: { name: string; nominees: Nominee[] }, photos: Photos): HTMLElement {
  const nominee = nominees.find(({ id }) => photos.has(id));
  return nominee ? photoOf(nominee, photos) : substituteFor(name);
}

function substituteFor(name: string): HTMLElement {
  const substitute = fromTemplate('substitute');
  slot(substitute, 'initial').textContent = initialOf(name);
  return substitute;
}

const aspectOf = (photo: HTMLElement) =>
  photo instanceof HTMLImageElement && photo.naturalHeight ? photo.naturalWidth / photo.naturalHeight : POSTER_ASPECT;

/** Puts photos side by side in a frame with their proportions, so that nothing is cut off. Returns the frame's width divided by its height. */
function framePhotos(frame: HTMLElement, photos: HTMLElement[]): number {
  const aspect = photos.reduce((sum, photo) => sum + aspectOf(photo), 0);
  // Shares of the frame, because less than 1 in total would leave a part of it empty.
  for (const photo of photos) photo.style.flexGrow = String(aspectOf(photo) / aspect);
  frame.style.setProperty('--aspect', String(aspect));
  frame.append(...photos);
  return aspect;
}

interface Card {
  /** Those who share the card, each with the Nominees whose photo can be used. */
  people: { name: string; nominees: Nominee[] }[];
  label: string | null;
  text: string | null;
}

/** Fills a list with cards, in as many rows as they need. With more than one there is only room for the names. */
function drawCards(list: HTMLElement, cards: Card[], photos: Photos) {
  const wall = cards.length > LARGE_CARDS;
  list.toggleAttribute('data-wall', wall);
  // Five rows of six is as much as a wall has room for, so then its rows get longer.
  const rows = wall ? Math.min(5, Math.ceil(cards.length / 5)) : Math.ceil(cards.length / CARDS_PER_ROW);
  const columns = Math.ceil(cards.length / rows);
  const inLastRow = cards.length - columns * (rows - 1);
  list.style.setProperty('--rows', String(rows));
  list.style.setProperty('--columns', String(columns));
  const aspects: number[] = [];
  /** The winner of the Grand Prize can be in the gallery twice, but an element only once. A copy is not requested again either. */
  const used = new Set<HTMLElement>();
  const unused = (photo: HTMLElement) => {
    const free = used.has(photo) ? photo.cloneNode(true) as HTMLElement : photo;
    used.add(free);
    return free;
  };
  list.append(...cards.map(({ people, label, text }, i) => {
    const card = fromTemplate('nominee');
    aspects.push(framePhotos(slot(card, 'photo'), people.map((person) => unused(photoOfPerson(person, photos)))));
    fill(card, 'label', label);
    slot(card, 'name').textContent = nameList.format(people.map(({ name }) => name));
    fill(card, 'text', rows > 1 ? null : text);
    card.style.setProperty('--order', String(i));
    // Centre the last row: each empty place moves it by half a column.
    if (rows > 1 && i === cards.length - inLastRow) card.style.gridColumn = `${columns - inLastRow + 1} / span 2`;
    return card;
  }));
  // The columns fit the narrowest photo; wider ones, such as of a couple, are less high.
  list.style.setProperty('--card-aspect', String(Math.min(...aspects)));
}

/** The number of rows that gives the largest photos. In rem, for a 16:9 screen; `.guests` in show.astro works out the exact size. */
function rowsFor(count: number): number {
  const [width, height, gap, name] = [91, 37.5, 1.25, 2.5];
  const photoSize = (rows: number) => Math.min((width + gap) / Math.ceil(count / rows) - gap, (height + gap) / rows - gap - name);
  let best = 1;
  for (let rows = 2; rows <= count; rows++) if (photoSize(rows) > photoSize(best)) best = rows;
  return best;
}

function drawGuests(list: HTMLElement, guests: PresentedGuest[], photos: Photos) {
  const rows = rowsFor(guests.length);
  list.style.setProperty('--rows', String(rows));
  list.style.setProperty('--columns', String(Math.ceil(guests.length / rows)));
  list.append(...guests.map(({ name, nominee }, i) => {
    const item = fromTemplate('guest');
    slot(item, 'photo').append(nominee ? photoOf(nominee, photos) : substituteFor(name));
    slot(item, 'name').textContent = name;
    // Faster than for Nominees, because there are many more.
    item.style.setProperty('--order', String(i / 2));
    return item;
  }));
}

const personOf = (nominee: Nominee) => ({ name: nominee.name, nominees: [nominee] });

const chosen = (contest: Contest, ids: string[]) => contest.nominees.filter(({ id }) => ids.includes(id));

function galleryCard({ contest, winnerIds }: ContestWinners): Card {
  return { people: chosen(contest, winnerIds).map(personOf), label: contest.title, text: null };
}

const voteCount = (votes: number) => `${votes} ${votes === 1 ? 'voto' : 'votos'}`;

/** `nameOf` gives the name for an ID in the result. */
function drawStanding(screen: HTMLElement, title: string, result: Parameters<typeof standingOf>[0], nameOf: (id: string) => string) {
  const { total, entries } = standingOf(result);
  const standing = fromTemplate('standing');
  slot(standing, 'title').textContent = title;
  slot(standing, 'total').textContent = voteCount(total);
  slot(standing, 'entries').append(...entries.map(({ nomineeIds, named, wins, votes, share }) => {
    const entry = fromTemplate('standing-entry');
    entry.toggleAttribute('data-wins', wins);
    slot(entry, 'name').textContent = named
      ? nameOf(nomineeIds[0])
      : `Mais ${nomineeIds.length} ${nomineeIds.length === 1 ? 'indicado' : 'indicados'}`;
    slot(entry, 'votes').textContent = `${voteCount(votes)} · ${percent.format(share)}`;
    slot(entry, 'bar').style.width = `${share * 100}%`;
    return entry;
  }));
  slot(screen, 'standing').append(standing);
}

/** When each Contest is added to the total, in milliseconds: slower when there are few. */
const COUNT_START_MS = 1_200;
const countPace = (contests: number) => Math.min(1_100, 12_000 / contests);

/** Adds the Votes of one Contest after the other to the total, while its line lights up. The text has the total from the start, for screen readers. */
function drawCount(screen: HTMLElement, { counts, total }: GrandPrize) {
  const pace = countPace(counts.length);
  const end = COUNT_START_MS + pace * counts.length;
  const list = slot(screen, 'contests');
  list.style.setProperty('--columns', String(Math.min(4, Math.ceil(counts.length / 6))));
  list.append(...counts.map(({ contest, votes }, i) => {
    const item = fromTemplate('grand-count-contest');
    slot(item, 'contest').textContent = contest.title;
    slot(item, 'votes').textContent = `+${votes}`;
    item.style.setProperty('--at', `${COUNT_START_MS + pace * i}ms`);
    return item;
  }));
  screen.style.setProperty('--end', `${end}ms`);
  slot(screen, 'total-label').textContent = total === 1 ? 'voto' : 'votos';
  countUp(slot(screen, 'total'), total, end, counts.map(({ votes }, i) => ({ at: COUNT_START_MS + pace * i, votes })));
}

/**
 * Shows a number that grows by each part at its moment. The number is a CSS
 * counter of `--count` (pages/show.astro), so it is an animation like the
 * others, and ends with them.
 */
function countUp(element: HTMLElement, total: number, duration: number, parts: { at: number; votes: number }[]) {
  slot(element, 'text').textContent = String(total);
  element.style.setProperty('--count', String(total));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let sum = 0;
  const frames = parts.flatMap(({ at, votes }, i) => {
    const before = sum;
    sum += votes;
    const next = parts[i + 1]?.at ?? duration;
    // It rests a moment before the next part.
    return [{ '--count': before, offset: at / duration }, { '--count': sum, offset: (at + (next - at) * 0.7) / duration }];
  });
  element.animate([{ '--count': 0, offset: 0 }, ...frames, { '--count': total, offset: 1 }], { duration, fill: 'backwards' });
}

/** When the winner's Votes start and stop counting, after the light has gone up (`--reveal` in pages/show.astro). */
const WINNER_COUNT_MS = { from: 5_200, to: 7_400 };

const contestCount = (count: number) => `${count} ${count === 1 ? 'categoria' : 'categorias'}`;

/** Such as "em 5 categorias · 2 prêmios da noite". */
function describeContender({ nominees, wins }: Contender): string {
  const awards = wins ? ` · ${wins} ${wins === 1 ? 'prêmio' : 'prêmios'} da noite` : '';
  return `em ${contestCount(nominees.length)}${awards}`;
}

function drawGrandWinner(screen: HTMLElement, { contenders, winners }: GrandPrize, photos: Photos) {
  const [winner] = winners;
  slot(screen, 'sparks').append(fromTemplate('confetti'));
  // Names are unique here, so they serve as IDs.
  const tally = contenders.map(({ name, votes }) => ({ nomineeId: name, votes }));
  drawStanding(screen, 'Placar geral da noite', { tally, winnerIds: winners.map(({ name }) => name) }, (name) => name);
  slot(screen, 'votes-label').textContent = winner.votes === 1 ? 'voto' : 'votos';
  countUp(slot(screen, 'votes'), winner.votes, WINNER_COUNT_MS.to, [{ at: WINNER_COUNT_MS.from, votes: winner.votes }]);
  if (winners.length > 1) {
    drawCards(slot(screen, 'nominees'), winners.map((person) => ({ people: [person], label: null, text: describeContender(person) })), photos);
    return;
  }
  const name = slot(screen, 'name');
  name.textContent = winner.name;
  name.toggleAttribute('data-long', winner.name.length > LONG_GRAND_NAME);
  slot(screen, 'detail').textContent = describeContender(winner);
  framePhotos(slot(screen, 'photo'), [photoOfPerson(winner, photos)]);
}

function drawGrand(screen: HTMLElement, kind: GrandKind, grand: GrandPrize, { data, photos }: ScreenContext) {
  slot(screen, 'event').textContent = data.event.title;
  switch (kind) {
    case 'grand-title':
      slot(screen, 'contests').textContent = contestCount(grand.counts.length);
      break;
    case 'grand-count':
      drawCount(screen, grand);
      break;
    case 'grand-finalists':
      drawCards(slot(screen, 'nominees'), grand.finalists.map((person) => ({ people: [person], label: null, text: null })), photos);
      break;
    case 'grand-winner':
      drawGrandWinner(screen, grand, photos);
  }
}

function bannerTitle(awards: number, grand: boolean): string {
  if (grand) return awards === 1 ? GRAND_PRIZE : `${GRAND_PRIZE} · ${awards} prêmios`;
  // Not "convidado", so that it suits everyone.
  if (!awards) return 'Presença de honra';
  return awards === 1 ? 'Vencedor' : `Vencedor · ${awards} prêmios`;
}

/** The banners for `playBanners`, which puts them on the screen. */
export function drawBanners(banners: Banner[], photos: Photos): PlayableBanner[] {
  return banners.map(({ name, nominees, contests, grand }, i) => {
    const won = [
      ...(grand ? [{ title: GRAND_PRIZE, subtitle: 'O nome mais votado da noite' }] : []),
      ...contests,
    ];
    const element = fromTemplate('banner');
    // Every other banner has its photo on the other side.
    element.toggleAttribute('data-flipped', i % 2 === 1);
    framePhotos(slot(element, 'photo'), [photoOfPerson({ name, nominees }, photos)]);
    slot(element, 'count').textContent = bannerTitle(won.length, grand);
    slot(element, 'honor').hidden = won.length > 0;
    const heading = slot(element, 'name');
    heading.textContent = name;
    heading.toggleAttribute('data-long', name.length > LONG_NAME);
    const awards = slot(element, 'awards');
    awards.hidden = !won.length;
    awards.style.setProperty('--count', String(won.length));
    awards.append(...won.map(({ title, subtitle }, order) => {
      const award = fromTemplate('banner-award');
      slot(award, 'contest').textContent = title;
      fill(award, 'subtitle', won.length > AWARDS_WITH_SUBTITLE ? null : subtitle);
      award.style.setProperty('--order', String(order + 3));
      return award;
    }));
    return { element, awards: won.length };
  });
}

/** What the button after a Contest's last screen says. */
function nextAfter({ contest, grandNext }: { contest: Contest; grandNext: boolean }, { contests }: ShowData): string {
  if (grandNext) return `Agora: o ${GRAND_PRIZE}`;
  const next = contests[contests.indexOf(contest) + 1];
  return next ? `Próxima: ${next.title}` : 'Continuar';
}

export function drawScreen(step: Step, { data, photos }: ScreenContext): HTMLElement {
  const tie = step.kind === 'winner' && step.result.winnerIds.length > 1;
  const grandTie = step.kind === 'grand-winner' && step.grand.winners.length > 1;
  const screen = fromTemplate(tie ? 'winners' : grandTie ? 'grand-winners' : step.kind);
  switch (step.kind) {
    case 'opening':
      slot(screen, 'event').textContent = data.event.title;
      break;
    case 'banners':
      slot(screen, 'event').textContent = data.event.title;
      slot(screen, 'sparks').append(fromTemplate('sparks'));
      break;
    case 'closing':
      slot(screen, 'event').textContent = data.event.title;
      slot(screen, 'next').hidden = !step.more;
      break;
    case 'guests':
      slot(screen, 'event').textContent = data.event.title;
      drawGuests(slot(screen, 'guests'), step.guests, photos);
      break;
    case 'title':
      slot(screen, 'number').textContent = numberOf(step.contest, data);
      fillTitle(screen, step.contest);
      fill(screen, 'subtitle', step.contest.subtitle);
      fill(screen, 'description', step.contest.description);
      break;
    case 'nominees': {
      slot(screen, 'number').textContent = numberOf(step.contest, data);
      fillTitle(screen, step.contest);
      fill(screen, 'subtitle', step.contest.subtitle);
      const cards = chosen(step.contest, step.result.finalistIds)
        .map((nominee, i) => ({ people: [personOf(nominee)], label: twoDigits(i + 1), text: nominee.text }));
      drawCards(slot(screen, 'nominees'), cards, photos);
      break;
    }
    case 'envelope':
      fillTitle(screen, step.contest);
      break;
    case 'winner': {
      const winners = chosen(step.contest, step.result.winnerIds);
      slot(screen, 'sparks').append(fromTemplate('sparks'));
      slot(screen, 'event').textContent = data.event.title;
      fillTitle(screen, step.contest);
      drawStanding(screen, 'Placar final da categoria', step.result, (id) => chosen(step.contest, [id])[0].name);
      slot(screen, 'next').textContent = nextAfter(step, data);
      if (tie) {
        drawCards(slot(screen, 'nominees'), winners.map((winner) => ({ people: [personOf(winner)], label: null, text: winner.text })), photos);
      } else {
        const [winner] = winners;
        const name = slot(screen, 'name');
        name.textContent = winner.name;
        name.toggleAttribute('data-long', winner.name.length > LONG_NAME);
        fill(screen, 'text', winner.text);
        framePhotos(slot(screen, 'photo'), [photoOf(winner, photos)]);
      }
      break;
    }
    case 'no-votes':
      fillTitle(screen, step.contest);
      slot(screen, 'next').textContent = nextAfter(step, data);
      break;
    case 'gallery':
      slot(screen, 'event').textContent = data.event.title;
      drawCards(slot(screen, 'nominees'), [
        ...(step.grand ? [{ people: step.grand.winners, label: GRAND_PRIZE, text: null }] : []),
        ...step.winners.map(galleryCard),
      ], photos);
      break;
    default:
      drawGrand(screen, step.kind, step.grand, { data, photos });
  }
  return screen;
}

/** What the bar at the top says next to the Event's title. */
function placeOf(step: Step, data: ShowData): string {
  switch (step.kind) {
    case 'opening': return 'Cerimônia ao vivo';
    case 'guests': return 'Os convidados';
    case 'gallery': return 'Galeria dos vencedores';
    case 'closing': return 'Encerramento';
    case 'banners': return 'O elenco da noite';
    case 'grand-title':
    case 'grand-count':
    case 'grand-finalists':
    case 'grand-envelope':
    case 'grand-winner': return GRAND_PRIZE;
    default: return `${numberOf(step.contest, data)} · ${step.contest.title}`;
  }
}

/** Brings the bar above the stage up to date. The Grand Prize and the banners have the whole screen, without the bar. */
export function drawFrame(frame: HTMLElement, step: Step, data: ShowData) {
  frame.toggleAttribute('data-full-screen', step.kind === 'banners' || 'grand' in step && step.kind !== 'gallery');
  slot(frame, 'event').textContent = data.event.title;
  slot(frame, 'place').textContent = placeOf(step, data);
}

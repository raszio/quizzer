// Draws the voting page's views in the markup of pages/index.astro. Names and
// texts come from N8N, so they are only ever set as text, never as HTML.
import { n8n, type Choice, type Contest, type Nominee } from '../n8n';
import { createSession, type PhoneMemory, type View } from './session.ts';

const PHONE_PROBLEMS = {
  incomplete: 'Número incompleto ou inválido. Digite o DDD e os 9 dígitos do celular, como (11) 90000-0000.',
  not_found: 'Número não encontrado, fale com o Davi',
};

/** The element marked `data-<part>` inside `root`. */
function part<E extends HTMLElement = HTMLElement>(root: ParentNode, name: string): E {
  const element = root.querySelector<E>(`[data-${name}]`);
  if (!element) throw new Error(`The page has no data-${name}`);
  return element;
}

function clone(template: string): HTMLElement {
  const { content } = part<HTMLTemplateElement>(document, template);
  return (content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
}

/** The browser can refuse storage; the Guest then types the number on each visit. */
const memory: PhoneMemory = {
  load() {
    try { return localStorage.getItem('gg-awards:phone'); } catch { return null; }
  },
  save(phone) {
    try { localStorage.setItem('gg-awards:phone', phone); } catch { /* not remembered */ }
  },
  clear() {
    try { localStorage.removeItem('gg-awards:phone'); } catch { /* nothing to forget */ }
  },
};

function drawNominee(nominee: Nominee, chosen: boolean): HTMLElement {
  const item = clone('nominee');
  item.toggleAttribute('data-chosen', chosen);
  part(item, 'nominee-name').textContent = nominee.name;
  part(item, 'nominee-text').textContent = nominee.text;
  part(item, 'nominee-text').hidden = !nominee.text;
  part(item, 'nominee-choice').hidden = !chosen;
  // The initial sits behind the photo and stays when the photo does not load.
  part(item, 'nominee-initial').textContent = [...nominee.name][0] ?? '';
  const photo = part<HTMLImageElement>(item, 'nominee-photo');
  photo.addEventListener('error', () => photo.remove());
  photo.src = nominee.photoUrl;
  return item;
}

function drawContest(contest: Contest, vote: Choice | undefined): HTMLElement {
  const section = clone('contest');
  const title = part(section, 'contest-title');
  title.id = `categoria-${contest.id}`;
  title.textContent = contest.title;
  section.setAttribute('aria-labelledby', title.id);
  part(section, 'contest-voted').hidden = !vote;
  part(section, 'nominees').replaceChildren(
    ...contest.nominees.map((nominee) => drawNominee(nominee, nominee.id === vote?.nomineeId)),
  );
  return section;
}

/** Fills the view's section. */
function draw(view: View, section: HTMLElement) {
  if (view.name === 'phone') {
    const input = part<HTMLInputElement>(section, 'phone-input');
    const problem = part(section, 'phone-problem');
    input.value = view.typed;
    input.setAttribute('aria-invalid', String(!!view.problem));
    problem.textContent = view.problem ? PHONE_PROBLEMS[view.problem] : '';
  } else if (view.name === 'confirm') {
    part(section, 'first-name').textContent = view.firstName;
  } else if (view.name === 'contests') {
    const { guest, event, contests, votes } = view.data;
    part(section, 'event-title').textContent = event.title;
    part(section, 'guest-name').textContent = guest.firstName;
    part(section, 'contests').replaceChildren(
      ...contests.map((contest) => drawContest(contest, votes.find((vote) => vote.contestId === contest.id))),
    );
  }
}

const sections = [...document.querySelectorAll<HTMLElement>('[data-view]')];
const status = part(document, 'status');
let opened = false;

function show(view: View) {
  for (const section of sections) section.hidden = section.dataset.view !== view.name;
  const section = sections.find((s) => !s.hidden)!;
  draw(view, section);
  // `loading` has nothing to focus, so it is announced instead.
  status.textContent = view.name === 'loading' ? 'Carregando…' : '';
  if (view.name === 'loading') return;

  // Take keyboard and screen reader users to what changed, but do not open the
  // keyboard on a Guest who has only just opened the page.
  if (view.name === 'phone' && view.problem) part(section, 'phone-input').focus();
  else if (opened) {
    section.querySelector('h1')?.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
  opened = true;
}

const eventId = new URLSearchParams(location.search).get('event')?.trim() || undefined;
const session = createSession({ n8n, memory, eventId, show });

part(document, 'phone-form').addEventListener('submit', (event) => {
  event.preventDefault();
  void session.submitPhone(part<HTMLInputElement>(document, 'phone-input').value);
});

const actions: Record<string, () => unknown> = {
  confirm: session.confirm,
  back: session.goBack,
  retry: session.retry,
  'change-number': session.changeNumber,
};
for (const button of document.querySelectorAll<HTMLElement>('[data-action]')) {
  button.addEventListener('click', () => actions[button.dataset.action!]());
}

void session.start();
